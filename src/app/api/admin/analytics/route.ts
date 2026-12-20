import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { getActiveEvent } from "@/lib/events";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  const { data: teams, error } = await supabase
    .from("teams")
    .select(
      "id, department, academic_year, category, email_verified, registration_status, created_at, team_members(id)"
    )
    .eq("event_id", event.id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Failed to load analytics." }, { status: 500 });
  }

  const rows = teams || [];
  let totalParticipants = 0;
  let verifiedRegistrations = 0;
  let pendingVerification = 0;
  let cancelledRegistrations = 0;

  const deptMap = new Map<string, number>();
  const yearMap = new Map<string, number>();
  const catMap = new Map<string, number>();
  const trendMap = new Map<string, number>();

  for (const row of rows) {
    const memberCount = Array.isArray(row.team_members) ? row.team_members.length : 1;
    totalParticipants += memberCount;

    if (row.registration_status === "confirmed") verifiedRegistrations++;
    else if (row.registration_status === "pending_verification") pendingVerification++;
    else if (row.registration_status === "cancelled") cancelledRegistrations++;

    deptMap.set(row.department, (deptMap.get(row.department) || 0) + 1);
    yearMap.set(row.academic_year, (yearMap.get(row.academic_year) || 0) + 1);
    catMap.set(row.category, (catMap.get(row.category) || 0) + 1);

    const day = new Date(row.created_at).toISOString().slice(0, 10);
    trendMap.set(day, (trendMap.get(day) || 0) + 1);
  }

  const toSortedArray = (map: Map<string, number>) =>
    Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

  return NextResponse.json({
    totalTeams: rows.length,
    totalParticipants,
    verifiedRegistrations,
    pendingVerification,
    cancelledRegistrations,
    byDepartment: toSortedArray(deptMap),
    byYear: toSortedArray(yearMap),
    byCategory: toSortedArray(catMap),
    trend: Array.from(trendMap.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date)),
  });
}
