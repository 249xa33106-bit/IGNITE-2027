import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { generateQrDataUrl } from "@/lib/qr";
import { getActiveEvent } from "@/lib/events";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const { id } = await context.params;
  const url = new URL(request.url);
  const passToken = url.searchParams.get("token");

  const admin = await getAuthenticatedAdmin();
  const supabase = createSupabaseAdminClient();

  const { data: team } = await supabase
    .from("teams")
    .select("*, team_members(*), registration_passes(*)")
    .eq("registration_id", id)
    .maybeSingle();

  if (!team) {
    return NextResponse.json({ error: "Registration not found." }, { status: 404 });
  }

  const activePass = (team.registration_passes || []).find(
    (p: { is_active: boolean }) => p.is_active
  );

  // Authorization: must be an active admin OR present the matching opaque pass token
  if (!admin && (!passToken || !activePass || activePass.pass_token !== passToken)) {
    return NextResponse.json(
      { error: "Unauthorized. Provide a valid registration pass token." },
      { status: 401 }
    );
  }

  const qrDataUrl = activePass ? await generateQrDataUrl(activePass.pass_token) : null;
  const event = await getActiveEvent();

  return NextResponse.json({
    team,
    event: {
      name: event.name,
      organization: event.organization,
      event_date: event.event_date,
      venue: event.venue,
      contact_email: event.contact_email,
    },
    qrDataUrl,
    passActive: Boolean(activePass),
  });
}
