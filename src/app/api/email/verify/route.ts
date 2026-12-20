import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getActiveEvent } from "@/lib/events";
import { verifyEmailSchema } from "@/lib/validation";
import { checkRateLimit, generatePassToken, getClientIp, sha256 } from "@/lib/security";
import { sendConfirmationEmail } from "@/lib/email";
import type { TeamMember, TeamRecord } from "@/lib/types";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`verify:${ip}`, 15, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification attempts. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = verifyEmailSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid verification input." },
      { status: 400 }
    );
  }

  const supabase = createSupabaseAdminClient();
  const { token, email, otp } = parsed.data;

  // Locate verification record
  let verification;
  if (token) {
    const { data } = await supabase
      .from("email_verifications")
      .select("*")
      .eq("token_hash", sha256(token))
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    verification = data;
  } else if (email && otp) {
    const { data } = await supabase
      .from("email_verifications")
      .select("*")
      .eq("email", email)
      .is("used_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (data && data.otp_hash !== sha256(otp)) {
      await supabase
        .from("email_verifications")
        .update({ attempts: (data.attempts || 0) + 1 })
        .eq("id", data.id);
      return NextResponse.json(
        { error: "Incorrect verification code. Please check your email and try again." },
        { status: 400 }
      );
    }
    verification = data;
  }

  if (!verification) {
    return NextResponse.json(
      { error: "Verification code or link is invalid or has already been used." },
      { status: 400 }
    );
  }

  if (new Date(verification.expires_at) < new Date()) {
    return NextResponse.json(
      { error: "This verification link/code has expired. Please request a new one." },
      { status: 410 }
    );
  }

  if ((verification.attempts || 0) >= 5) {
    return NextResponse.json(
      { error: "Maximum verification attempts exceeded. Please request a new code." },
      { status: 429 }
    );
  }

  // Mark verification record as used (one-time use)
  await supabase
    .from("email_verifications")
    .update({ used_at: new Date().toISOString() })
    .eq("id", verification.id);

  // Atomically assign unique registration ID & issue QR pass token
  const passToken = generatePassToken(verification.team_id);
  const { data: rpcResult, error: rpcError } = await supabase.rpc(
    "confirm_team_registration",
    {
      p_team_id: verification.team_id,
      p_pass_token: passToken,
    }
  );

  if (rpcError || !rpcResult || rpcResult.length === 0) {
    console.error("[email/verify] confirm_team_registration RPC error:", rpcError);
    return NextResponse.json(
      { error: "Failed to finalize registration confirmation. Please contact support." },
      { status: 500 }
    );
  }

  const assignedRegistrationId = rpcResult[0].assigned_registration_id as string;

  // Fetch full team & members + active pass token
  const [{ data: team }, { data: members }, { data: pass }] = await Promise.all([
    supabase.from("teams").select("*").eq("id", verification.team_id).single(),
    supabase.from("team_members").select("*").eq("team_id", verification.team_id).order("is_leader", { ascending: false }),
    supabase
      .from("registration_passes")
      .select("pass_token")
      .eq("team_id", verification.team_id)
      .eq("is_active", true)
      .maybeSingle(),
  ]);

  const activePassToken = pass?.pass_token || passToken;
  const event = await getActiveEvent();

  // Send confirmation email (if email fails, registration remains confirmed!)
  let emailSent = false;
  if (team) {
    const emailRes = await sendConfirmationEmail({
      event,
      team: team as TeamRecord,
      members: (members || []) as TeamMember[],
      passToken: activePassToken,
    });
    emailSent = emailRes.ok;
  }

  return NextResponse.json({
    ok: true,
    registrationId: assignedRegistrationId,
    passToken: activePassToken,
    emailSent,
    message: emailSent
      ? "Email verified and team registration confirmed! Your QR pass has been emailed to you."
      : "Email verified and team registration confirmed! (Confirmation email could not be sent right now; you can download your QR pass below or ask an organizer to resend it.)",
  });
}
