import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getActiveEvent } from "@/lib/events";
import { teamRegistrationSchema } from "@/lib/validation";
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
  const rl = checkRateLimit(`register:${ip}`, 10, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Database is not configured. Add Supabase credentials to .env.local." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const parsed = teamRegistrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const event = await getActiveEvent();

  if (!event.is_registration_open) {
    return NextResponse.json(
      { error: "Registrations are currently closed for this event." },
      { status: 403 }
    );
  }

  if (event.registration_deadline && new Date(event.registration_deadline) < new Date()) {
    return NextResponse.json(
      { error: "The registration deadline has passed." },
      { status: 403 }
    );
  }

  // Enforce configurable team size (leader + additional members)
  const totalMembers = 1 + data.members.length;
  if (totalMembers < event.min_team_size || totalMembers > event.max_team_size) {
    return NextResponse.json(
      {
        error: `Team size must be between ${event.min_team_size} and ${event.max_team_size} members (including the team leader).`,
      },
      { status: 400 }
    );
  }

  // Prevent duplicate emails within the same team
  const seenEmails = new Set<string>([data.leader_email.toLowerCase()]);
  for (const m of data.members) {
    const email = m.member_email.toLowerCase();
    if (seenEmails.has(email)) {
      return NextResponse.json(
        { error: `Duplicate email address in team: ${m.member_email}. Every member must have a unique email.` },
        { status: 400 }
      );
    }
    seenEmails.add(email);
  }

  const supabase = createSupabaseAdminClient();

  // Check if leader email already registered for this event
  const { data: existingTeam } = await supabase
    .from("teams")
    .select("id, registration_status, email_verified")
    .eq("event_id", event.id)
    .eq("leader_email", data.leader_email)
    .maybeSingle();

  if (existingTeam) {
    return NextResponse.json(
      {
        error: existingTeam.email_verified
          ? "A confirmed team is already registered with this leader email."
          : "A pending registration already exists for this leader email. Verify the team leader's email to complete it.",
        existingPending: !existingTeam.email_verified,
      },
      { status: 409 }
    );
  }

  // Insert team (pending verification — NOT confirmed yet)
  const { data: team, error: teamError } = await supabase
    .from("teams")
    .insert({
      event_id: event.id,
      team_name: data.team_name,
      project_title: data.project_title,
      category: data.category,
      problem_statement: data.problem_statement,
      proposed_solution: data.proposed_solution,
      short_description: data.short_description,
      leader_name: data.leader_name,
      leader_email: data.leader_email,
      leader_phone: data.leader_phone,
      college: data.college,
      department: data.department,
      academic_year: data.academic_year,
      email_verified: false,
      registration_status: "pending_verification",
      terms_accepted: true,
      terms_accepted_at: new Date().toISOString(),
    })
    .select("id, team_name, leader_name, leader_email")
    .single();

  if (teamError || !team) {
    console.error("[teams/register] Insert error:", teamError);
    return NextResponse.json(
      { error: "Unable to create team registration. Please try again." },
      { status: 500 }
    );
  }

  // Insert team members (leader + additional members)
  const membersToInsert = [
    {
      team_id: team.id,
      member_name: data.leader_name,
      member_email: data.leader_email,
      department: data.department,
      academic_year: data.academic_year,
      is_leader: true,
    },
    ...data.members.map((m) => ({
      team_id: team.id,
      member_name: m.member_name,
      member_email: m.member_email,
      department: m.department,
      academic_year: m.academic_year,
      is_leader: false,
    })),
  ];

  const { error: membersError } = await supabase
    .from("team_members")
    .insert(membersToInsert);

  if (membersError) {
    await supabase.from("teams").delete().eq("id", team.id);
    console.error("[teams/register] Members insert error:", membersError);
    return NextResponse.json(
      { error: "Unable to save team members. Please ensure all member emails are unique." },
      { status: 500 }
    );
  }

  // Generate verification token + 6-digit OTP for TEAM LEADER ONLY (hashed at rest)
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

  return NextResponse.json(
    {
      teamId: team.id,
      email: team.leader_email,
      status: "pending_verification",
      emailSent: emailResult.ok,
      message: emailResult.ok
        ? "Registration saved. Please verify the team leader's email address using the OTP or link sent to their inbox."
        : "Registration saved, but we could not send the verification email automatically. Add RESEND_API_KEY in .env.local or click Resend Code on the verification page.",
    },
    { status: 201 }
  );
}
