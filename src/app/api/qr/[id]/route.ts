import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin, logAdminAction } from "@/lib/auth";

/**
 * Protected QR lookup endpoint — ONLY authorized administrators may resolve
 * a QR pass token to view team details.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const { id: passToken } = await context.params;
  const supabase = createSupabaseAdminClient();

  const { data: pass } = await supabase
    .from("registration_passes")
    .select(
      "id, registration_id, pass_token, is_active, issued_at, revoked_at, revoked_reason, last_scanned_at, team_id"
    )
    .eq("pass_token", passToken)
    .maybeSingle();

  if (!pass) {
    return NextResponse.json({ error: "QR pass not found or invalid." }, { status: 404 });
  }

  const { data: team } = await supabase
    .from("teams")
    .select("id, registration_id, team_name, project_title, category, leader_name, college, department, academic_year, registration_status, team_members(id)")
    .eq("id", pass.team_id)
    .single();

  if (!team) {
    return NextResponse.json({ error: "Associated team not found." }, { status: 404 });
  }

  await supabase
    .from("registration_passes")
    .update({
      last_scanned_at: new Date().toISOString(),
      last_scanned_by: admin.id,
    })
    .eq("id", pass.id);

  await logAdminAction({
    admin,
    action: "qr_pass_scanned",
    entityType: "registration_pass",
    entityId: pass.registration_id,
  });

  return NextResponse.json({
    valid: pass.is_active && team.registration_status === "confirmed",
    passActive: pass.is_active,
    revokedReason: pass.revoked_reason,
    registrationId: team.registration_id,
    teamName: team.team_name,
    projectTitle: team.project_title,
    category: team.category,
    leaderName: team.leader_name,
    college: team.college,
    department: team.department,
    academicYear: team.academic_year,
    memberCount: Array.isArray(team.team_members) ? team.team_members.length : 0,
    registrationStatus: team.registration_status,
    scannedAt: new Date().toISOString(),
  });
}
