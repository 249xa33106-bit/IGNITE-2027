import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { getActiveEvent } from "@/lib/events";
import { adminStatusUpdateSchema } from "@/lib/validation";
import { generatePassToken } from "@/lib/security";
import { sendCancellationEmail } from "@/lib/email";
import type { TeamRecord } from "@/lib/types";

export async function GET(request: Request) {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const url = new URL(request.url);
  const search = url.searchParams.get("search")?.trim() || "";
  const department = url.searchParams.get("department")?.trim() || "";
  const year = url.searchParams.get("year")?.trim() || "";
  const category = url.searchParams.get("category")?.trim() || "";
  const status = url.searchParams.get("status")?.trim() || "";

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  let query = supabase
    .from("teams")
    .select("*, team_members(*), registration_passes(*)")
    .eq("event_id", event.id)
    .order("created_at", { ascending: false });

  if (department) query = query.eq("department", department);
  if (year) query = query.eq("academic_year", year);
  if (category) query = query.eq("category", category);
  if (status) query = query.eq("registration_status", status);
  if (search) {
    const safe = search.replace(/[%_,]/g, "");
    query = query.or(
      `registration_id.ilike.%${safe}%,team_name.ilike.%${safe}%,leader_name.ilike.%${safe}%,leader_email.ilike.%${safe}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to fetch teams." }, { status: 500 });
  }

  return NextResponse.json({ teams: data || [] });
}

export async function PATCH(request: Request) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = adminStatusUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid status update payload." }, { status: 400 });
  }

  const { teamId, status, reason } = parsed.data;
  const supabase = createSupabaseAdminClient();
  const event = await getActiveEvent();

  const { data: team } = await supabase
    .from("teams")
    .select("*")
    .eq("id", teamId)
    .single();

  if (!team) {
    return NextResponse.json({ error: "Team not found." }, { status: 404 });
  }

  if (status === "cancelled") {
    await supabase
      .from("teams")
      .update({
        registration_status: "cancelled",
        cancelled_at: new Date().toISOString(),
        cancellation_reason: reason || "Cancelled by administrator",
      })
      .eq("id", teamId);

    // Revoke active QR passes
    await supabase
      .from("registration_passes")
      .update({
        is_active: false,
        revoked_at: new Date().toISOString(),
        revoked_reason: reason || "Registration cancelled",
      })
      .eq("team_id", teamId)
      .eq("is_active", true);

    await sendCancellationEmail({
      event,
      team: team as TeamRecord,
      reason,
    });

    await logAdminAction({
      admin,
      action: "team_cancelled",
      entityType: "team",
      entityId: team.registration_id || team.id,
      metadata: { reason },
    });

    return NextResponse.json({ ok: true, status: "cancelled" });
  }

  // Restore / regenerate QR pass (only if email was verified)
  const passToken = generatePassToken(teamId);
  const { data: rpcResult, error: rpcError } = await supabase.rpc(
    "confirm_team_registration",
    { p_team_id: teamId, p_pass_token: passToken }
  );

  if (rpcError) {
    return NextResponse.json({ error: "Failed to confirm team." }, { status: 500 });
  }

  await logAdminAction({
    admin,
    action: "team_confirmed_or_pass_regenerated",
    entityType: "team",
    entityId: rpcResult?.[0]?.assigned_registration_id || teamId,
  });

  return NextResponse.json({
    ok: true,
    status: "confirmed",
    registrationId: rpcResult?.[0]?.assigned_registration_id,
    passToken,
  });
}
