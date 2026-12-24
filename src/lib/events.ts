import { createSupabaseAdminClient, isSupabaseConfigured } from "./supabase/server";
import type { EventConfig } from "./types";

const FALLBACK_EVENT: EventConfig = {
  id: "00000000-0000-0000-0000-000000000001",
  slug: "ignite-2027",
  name: "IGNITE 2027 — CIE Startup Day",
  tagline: "Innovation starts here. Build the future.",
  organization: "Centre for Innovation and Entrepreneurship",
  description:
    "The flagship annual entrepreneurship summit bringing together student innovators, aspiring entrepreneurs, mentors, and faculty for a full day of idea pitching, prototyping, collaboration, and showcasing innovative solutions.",
  event_date: "2027-01-23T09:00:00+05:30",
  registration_deadline: "2027-01-20T23:59:59+05:30",
  venue: "GPREC Auditorium",
  contact_email: "cie.info.events@gmail.com",
  contact_phone: "+91 98765 43210",
  min_team_size: 2,
  max_team_size: 4,
  categories: [
    "FinTech",
    "EdTech",
    "HealthTech",
    "AI & DeepTech",
    "Sustainability",
    "Social Impact",
    "Hardware & IoT",
    "Consumer & SaaS",
  ],
  is_registration_open: true,
  id_prefix: "IGN-2027",
  next_sequence: 1,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

/**
 * Fetch the active event configuration from Supabase.
 * Falls back to default branding copy ONLY for read-only public rendering when
 * Supabase credentials have not yet been configured in .env.local.
 */
export async function getActiveEvent(): Promise<EventConfig> {
  if (!isSupabaseConfigured()) {
    return FALLBACK_EVENT;
  }

  try {
    const slug = process.env.DEFAULT_EVENT_SLUG || "ignite-2027";
    const supabase = createSupabaseAdminClient();
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("slug", slug)
      .single();

    if (error || !data) {
      return FALLBACK_EVENT;
    }

    return {
      ...data,
      categories: Array.isArray(data.categories) ? data.categories : FALLBACK_EVENT.categories,
    } as EventConfig;
  } catch {
    return FALLBACK_EVENT;
  }
}

export function formatEventDate(iso: string | null): string {
  if (!iso) return "Date to be announced";
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}
