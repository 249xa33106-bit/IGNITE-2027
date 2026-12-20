import { NextResponse } from "next/server";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { requireAdmin, logAdminAction } from "@/lib/auth";
import { getActiveEvent } from "@/lib/events";
import { adminEventUpdateSchema } from "@/lib/validation";

export async function GET() {
  const { errorResponse } = await requireAdmin();
  if (errorResponse) return errorResponse;

  const event = await getActiveEvent();
  return NextResponse.json({ event });
}

export async function PUT(request: Request) {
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

  const parsed = adminEventUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid settings payload.", fieldErrors: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const event = await getActiveEvent();
  const supabase = createSupabaseAdminClient();

  const { data, error } = await supabase
    .from("events")
    .update({
      ...parsed.data,
      event_date: parsed.data.event_date || null,
      registration_deadline: parsed.data.registration_deadline || null,
      description: parsed.data.description || null,
      contact_phone: parsed.data.contact_phone || null,
    })
    .eq("id", event.id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Failed to save event settings." }, { status: 500 });
  }

  await logAdminAction({
    admin,
    action: "event_settings_updated",
    entityType: "event",
    entityId: event.id,
  });

  return NextResponse.json({ ok: true, event: data });
}
