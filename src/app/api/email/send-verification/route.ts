import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getActiveEvent } from "@/lib/events";
import { sendVerificationSchema } from "@/lib/validation";
import {
  checkRateLimit,
  generateOtp,
  generateSecureToken,
  getClientIp,
  sha256,
} from "@/lib/security";
import { sendVerificationEmail } from "@/lib/email";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`send-verify:${ip}`, 5, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many verification email requests. Please wait before trying again." },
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

  const parsed = sendVerificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Please provide a valid email address." }, { status: 400 });
  }

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  const { data: team } = await supabase
    .from("teams")
    .select("id, team_name, leader_name, leader_email, email_verified, registration_status")
    .eq("event_id", event.id)
    .eq("leader_email", parsed.data.email)
    .maybeSingle();

  // Generic success response to prevent email enumeration
  if (!team || team.email_verified || team.registration_status === "cancelled") {
    return NextResponse.json({
      ok: true,
      message: "If a pending registration exists for this email, a new verification code has been sent.",
    });
  }

  // Per-email rate limit (max 3 per 15 mins)
  const emailRl = checkRateLimit(`send-verify-email:${team.leader_email}`, 3, 15 * 60 * 1000);
  if (!emailRl.allowed) {
    return NextResponse.json(
      { error: "A verification code was sent recently. Please check your inbox or wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(emailRl.retryAfterSeconds) } }
    );
  }

  // Invalidate prior unused tokens for this team
  await supabase
    .from("email_verifications")
    .update({ used_at: new Date().toISOString() })
    .eq("team_id", team.id)
    .is("used_at", null);

  const rawToken = generateSecureToken(32);
  const rawOtp = generateOtp();
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  await supabase.from("email_verifications").insert({
    team_id: team.id,
    email: team.leader_email,
    token_hash: sha256(rawToken),
    otp_hash: sha256(rawOtp),
    expires_at: expiresAt,
  });

  const emailResult = await sendVerificationEmail({
    event,
    teamId: team.id,
    teamName: team.team_name,
    leaderName: team.leader_name,
    leaderEmail: team.leader_email,
    otp: rawOtp,
    token: rawToken,
  });

  return NextResponse.json({
    ok: emailResult.ok,
    message: emailResult.ok
      ? "A new verification code and link have been sent to your email."
      : "Could not send verification email. Please contact the event organizer.",
  });
}
