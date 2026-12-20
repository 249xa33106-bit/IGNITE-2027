import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function PrivacyPage() {
  const event = await getActiveEvent();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-[#10213A]">Privacy Policy</h1>
        <div className="mt-6 space-y-5 text-sm text-slate-600 leading-relaxed bg-white border border-slate-200 rounded-xl p-8">
          <p>
            The <strong>{event.organization}</strong> collects only the information required to register, verify, and coordinate student teams participating in {event.name}.
          </p>
          <h2 className="text-base font-bold text-[#10213A]">Information We Collect</h2>
          <p>
            Team details, project summaries, team leader contact information (name, email, phone, college, department, academic year), and individual team member records.
          </p>
          <h2 className="text-base font-bold text-[#10213A]">Security & QR Passes</h2>
          <p>
            QR registration passes contain only an opaque, cryptographically signed reference token and never embed personal contact details. Access to participant data is strictly restricted to authorized administrators via authenticated sessions and database Row Level Security (RLS).
          </p>
          <h2 className="text-base font-bold text-[#10213A]">Contact</h2>
          <p>
            For data correction or removal requests, email <a href={`mailto:${event.contact_email}`} className="text-[#2563EB] hover:underline">{event.contact_email}</a>.
          </p>
        </div>
      </main>
      <Footer event={event} />
    </div>
  );
}
