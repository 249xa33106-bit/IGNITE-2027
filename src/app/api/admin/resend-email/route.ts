import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { getActiveEvent } from "@/lib/events";
import { sendConfirmationEmail } from "@/lib/email";
import type { TeamMember, TeamRecord } from "@/lib/types";

export async function POST(request: Request) {
  const { admin, errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: { teamId?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!body.teamId) {
    return NextResponse.json({ error: "teamId is required." }, { status: 400 });
  }

  const supabase = createSupabaseAdminClient();
  const [{ data: team }, { data: members }, { data: pass }] = await Promise.all([
    supabase.from("teams").select("*").eq("id", body.teamId).single(),
    supabase
      .from("team_members")
      .select("*")
      .eq("team_id", body.teamId)
      .order("is_leader", { ascending: false }),
    supabase
      .from("registration_passes")
      .select("pass_token")
      .eq("team_id", body.teamId)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  if (!team || !team.registration_id || !pass?.pass_token) {
    return NextResponse.json(
      { error: "Only confirmed teams with an active QR pass can receive a confirmation email." },
      { status: 400 }
    );
  }

  const event = await getActiveEvent();
  const result = await sendConfirmationEmail({
    event,
    team: team as TeamRecord,
    members: (members || []) as TeamMember[],
    passToken: pass.pass_token,
    isResend: true,
  });

  await logAdminAction({
    admin,
    action: "confirmation_email_resent",
    entityType: "team",
    entityId: team.registration_id,
    metadata: { ok: result.ok, error: result.error },
  });

  return NextResponse.json({
    ok: result.ok,
    message: result.ok
      ? `Confirmation email resent to ${team.leader_email}.`
      : result.error || "Failed to resend email.",
  }, { status: result.ok ? 200 : 502 });
}
