import nodemailer from "nodemailer";
import { Resend } from "resend";
import { createSupabaseAdminClient } from "./supabase/server";
import { generateQrBuffer } from "./qr";
import { formatEventDate } from "./events";
import type { EventConfig, TeamMember, TeamRecord } from "./types";

function getSmtpTransporter() {
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_APP_PASSWORD;
  if (!user || !pass) return null;

  return nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: pass.replace(/\s+/g, "") },
  });
}

function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || apiKey.startsWith("re_your_")) return null;
  return new Resend(apiKey);
}

function getFromAddress(): string {
  if (process.env.SMTP_USER && process.env.SMTP_APP_PASSWORD) {
    return `IGNITE 2027 <${process.env.SMTP_USER}>`;
  }
  return process.env.EMAIL_FROM || "IGNITE 2027 <onboarding@resend.dev>";
}

function emailLayout(title: string, bodyHtml: string, event: EventConfig): string {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F7F9FC;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#182438;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F7F9FC;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" style="max-width:600px;background:#FFFFFF;border:1px solid #E2E8F0;border-radius:12px;overflow:hidden;">
        <tr>
          <td style="background:#10213A;padding:28px 32px;color:#FFFFFF;">
            <div style="font-size:11px;letter-spacing:0.14em;text-transform:uppercase;color:#93C5FD;font-weight:600;">${event.organization}</div>
            <div style="font-size:22px;font-weight:700;margin-top:6px;letter-spacing:-0.02em;">${event.name}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:32px;">
            <h1 style="margin:0 0 16px;font-size:20px;color:#10213A;font-weight:700;">${title}</h1>
            ${bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="background:#F7F9FC;padding:20px 32px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;">
            <div>${event.venue} • ${formatEventDate(event.event_date)}</div>
            <div style="margin-top:4px;">Need help? Contact <a href="mailto:${event.contact_email}" style="color:#2563EB;text-decoration:none;">${event.contact_email}</a></div>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function logEmail(params: {
  teamId: string | null;
  recipientEmail: string;
  emailType: "verification" | "confirmation" | "cancellation" | "resend_confirmation";
  status: "sent" | "failed";
  providerMessageId?: string;
  errorMessage?: string;
}) {
  try {
    const supabase = createSupabaseAdminClient();
    await supabase.from("email_logs").insert({
      team_id: params.teamId,
      recipient_email: params.recipientEmail,
      email_type: params.emailType,
      status: params.status,
      provider_message_id: params.providerMessageId ?? null,
      error_message: params.errorMessage ?? null,
    });
  } catch (err) {
    console.error("[email_logs] Failed to log email delivery:", err);
  }
}

async function dispatchEmail(params: {
  teamId: string | null;
  to: string;
  subject: string;
  html: string;
  emailType: "verification" | "confirmation" | "cancellation" | "resend_confirmation";
  attachments?: { filename: string; content: Buffer }[];
}): Promise<{ ok: boolean; error?: string }> {
  const from = getFromAddress();

  // 1. Prefer Gmail SMTP (works for ANY recipient email without a custom domain)
  const smtp = getSmtpTransporter();
  if (smtp) {
    try {
      const info = await smtp.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        html: params.html,
        attachments: params.attachments?.map((a) => ({
          filename: a.filename,
          content: a.content,
        })),
      });
      await logEmail({
        teamId: params.teamId,
        recipientEmail: params.to,
        emailType: params.emailType,
        status: "sent",
        providerMessageId: info.messageId,
      });
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Gmail SMTP send error";
      await logEmail({
        teamId: params.teamId,
        recipientEmail: params.to,
        emailType: params.emailType,
        status: "failed",
        errorMessage: message,
      });
      return { ok: false, error: message };
    }
  }

  // 2. Fallback to Resend
  const resend = getResendClient();
  if (!resend) {
    await logEmail({
      teamId: params.teamId,
      recipientEmail: params.to,
      emailType: params.emailType,
      status: "failed",
      errorMessage: "Neither SMTP_USER/SMTP_APP_PASSWORD nor RESEND_API_KEY is configured",
    });
    return { ok: false, error: "Email service not configured" };
  }

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      attachments: params.attachments,
    });
    if (error) {
      await logEmail({
        teamId: params.teamId,
        recipientEmail: params.to,
        emailType: params.emailType,
        status: "failed",
        errorMessage: error.message,
      });
      return { ok: false, error: error.message };
    }
    await logEmail({
      teamId: params.teamId,
      recipientEmail: params.to,
      emailType: params.emailType,
      status: "sent",
      providerMessageId: data?.id,
    });
    return { ok: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown email error";
    await logEmail({
      teamId: params.teamId,
      recipientEmail: params.to,
      emailType: params.emailType,
      status: "failed",
      errorMessage: message,
    });
    return { ok: false, error: message };
  }
}

export async function sendVerificationEmail(params: {
  event: EventConfig;
  teamId: string;
  teamName: string;
  leaderName: string;
  leaderEmail: string;
  otp: string;
  token: string;
}): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const verifyUrl = `${baseUrl}/verify?token=${encodeURIComponent(params.token)}&email=${encodeURIComponent(params.leaderEmail)}`;

  const html = emailLayout(
    "Verify Your Email — Startup Day Registration",
    `<p style="margin:0 0 14px;line-height:1.6;">Hello ${params.leaderName},</p>
     <p style="margin:0 0 18px;line-height:1.6;">Thank you for starting the registration for team <strong>${params.teamName}</strong>. Please verify your email address to confirm your registration and receive your unique QR registration pass.</p>
     <div style="background:#EAF2FF;border:1px solid #BFDBFE;border-radius:10px;padding:20px;text-align:center;margin:24px 0;">
       <div style="font-size:12px;color:#1E40AF;text-transform:uppercase;letter-spacing:0.1em;font-weight:600;">One-Time Verification Code</div>
       <div style="font-size:32px;font-weight:700;letter-spacing:0.22em;color:#10213A;margin:10px 0;">${params.otp}</div>
       <div style="font-size:12px;color:#475569;">Valid for 30 minutes • Single use only</div>
     </div>
     <div style="text-align:center;margin:24px 0;">
       <a href="${verifyUrl}" style="display:inline-block;background:#2563EB;color:#FFFFFF;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:600;font-size:14px;">Verify Email & Confirm Team</a>
     </div>
     <p style="margin:18px 0 0;font-size:13px;color:#64748B;line-height:1.5;">Your team registration is <strong>not confirmed</strong> until verification is completed. If you did not initiate this request, you can safely ignore this email.</p>`,
    params.event
  );

  return dispatchEmail({
    teamId: params.teamId,
    to: params.leaderEmail,
    subject: `Verify Your Email – ${params.event.name}`,
    html,
    emailType: "verification",
  });
}

export async function sendConfirmationEmail(params: {
  event: EventConfig;
  team: TeamRecord;
  members: TeamMember[];
  passToken: string;
  isResend?: boolean;
}): Promise<{ ok: boolean; error?: string }> {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");
  const passUrl = `${baseUrl}/registration/${encodeURIComponent(params.team.registration_id || "")}?token=${encodeURIComponent(params.passToken)}`;
  const qrBuffer = await generateQrBuffer(params.passToken);

  const memberRows = params.members
    .map(
      (m) =>
        `<tr>
          <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;">${m.member_name}${m.is_leader ? " <strong>(Leader)</strong>" : ""}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#475569;">${m.department}</td>
          <td style="padding:8px 12px;border-bottom:1px solid #E2E8F0;font-size:13px;color:#475569;">${m.academic_year}</td>
        </tr>`
    )
    .join("");

  const html = emailLayout(
    "Your Startup Day Team Registration is Confirmed",
    `<p style="margin:0 0 14px;line-height:1.6;">Congratulations ${params.team.leader_name},</p>
     <p style="margin:0 0 20px;line-height:1.6;">Your team <strong>${params.team.team_name}</strong> is officially confirmed for ${params.event.name}.</p>
     <div style="background:#EAF2FF;border:1px solid #BFDBFE;border-radius:10px;padding:18px 20px;margin:20px 0;">
       <div style="font-size:11px;color:#1E40AF;text-transform:uppercase;letter-spacing:0.1em;font-weight:600;">Unique Registration ID</div>
       <div style="font-size:26px;font-weight:700;color:#10213A;margin-top:4px;letter-spacing:0.04em;">${params.team.registration_id}</div>
       <div style="font-size:13px;color:#334155;margin-top:8px;"><strong>Project:</strong> ${params.team.project_title} (${params.team.category})</div>
     </div>
     <h2 style="font-size:14px;text-transform:uppercase;letter-spacing:0.06em;color:#64748B;margin:24px 0 10px;">Registered Team Members</h2>
     <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
       <tr style="background:#F7F9FC;">
         <th align="left" style="padding:8px 12px;font-size:12px;color:#475569;">Name</th>
         <th align="left" style="padding:8px 12px;font-size:12px;color:#475569;">Department</th>
         <th align="left" style="padding:8px 12px;font-size:12px;color:#475569;">Year</th>
       </tr>
       ${memberRows}
     </table>
     <p style="margin:20px 0 12px;font-size:13px;color:#475569;line-height:1.5;">Your QR registration pass is attached to this email as a PNG image. Present it at the check-in desk on the event day.</p>
     <div style="text-align:center;margin:24px 0;">
       <a href="${passUrl}" style="display:inline-block;background:#10213A;color:#FFFFFF;text-decoration:none;padding:12px 26px;border-radius:8px;font-weight:600;font-size:14px;">View & Download Registration Pass</a>
     </div>`,
    params.event
  );

  return dispatchEmail({
    teamId: params.team.id,
    to: params.team.leader_email,
    subject: `Confirmed: ${params.team.registration_id} – ${params.event.name}`,
    html,
    emailType: params.isResend ? "resend_confirmation" : "confirmation",
    attachments: [
      {
        filename: `${params.team.registration_id}-qr-pass.png`,
        content: qrBuffer,
      },
    ],
  });
}

export async function sendCancellationEmail(params: {
  event: EventConfig;
  team: TeamRecord;
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const html = emailLayout(
    "Registration Cancelled",
    `<p style="margin:0 0 14px;line-height:1.6;">Hello ${params.team.leader_name},</p>
     <p style="margin:0 0 14px;line-height:1.6;">Your registration for team <strong>${params.team.team_name}</strong>${params.team.registration_id ? ` (ID: <strong>${params.team.registration_id}</strong>)` : ""} has been cancelled.</p>
     ${params.reason ? `<p style="margin:0 0 14px;padding:12px 16px;background:#F8FAFC;border-left:3px solid #94A3B8;font-size:13px;color:#334155;"><strong>Reason:</strong> ${params.reason}</p>` : ""}
     <p style="margin:0;font-size:13px;color:#64748B;line-height:1.5;">Any previously issued QR registration pass has been revoked. If you believe this was in error, please contact the organizing team.</p>`,
    params.event
  );

  return dispatchEmail({
    teamId: params.team.id,
    to: params.team.leader_email,
    subject: `Registration Cancelled – ${params.event.name}`,
    html,
    emailType: "cancellation",
  });
}
