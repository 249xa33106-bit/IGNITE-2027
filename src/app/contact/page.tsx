import { Mail, MapPin, Clock } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent, formatEventDate } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const event = await getActiveEvent();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
          Contact & Support
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#10213A] sm:text-4xl">
          Organizer Information
        </h1>
        <p className="mt-3 text-base text-slate-600">
          Have questions about team eligibility, email verification, or QR passes? Reach out to the organizing team below.
        </p>

        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Mail className="h-5 w-5 text-[#2563EB]" />
            <div className="mt-3 text-sm font-semibold text-[#10213A]">Support Email</div>
            <a
              href={`mailto:${event.contact_email}`}
              className="mt-1 block text-sm text-[#2563EB] hover:underline break-all"
            >
              {event.contact_email}
            </a>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <MapPin className="h-5 w-5 text-[#2563EB]" />
            <div className="mt-3 text-sm font-semibold text-[#10213A]">Venue</div>
            <div className="mt-1 text-sm text-slate-600">{event.venue}</div>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Clock className="h-5 w-5 text-[#2563EB]" />
            <div className="mt-3 text-sm font-semibold text-[#10213A]">Registration Deadline</div>
            <div className="mt-1 text-sm text-slate-600">
              {formatEventDate(event.registration_deadline)}
            </div>
          </div>
        </div>
      </main>
      <Footer event={event} />
    </div>
  );
}
