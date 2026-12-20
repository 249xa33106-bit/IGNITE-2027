import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const event = await getActiveEvent();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-[#10213A]">Terms & Conditions</h1>
        <div className="mt-6 space-y-5 text-sm text-slate-600 leading-relaxed bg-white border border-slate-200 rounded-xl p-8">
          <p>
            By registering a team for <strong>{event.name}</strong>, all team members agree to abide by the following terms:
          </p>
          <ul className="list-disc pl-5 space-y-2">
            <li>Each team leader email may register only one active team per event.</li>
            <li>Team size must remain within {event.min_team_size} to {event.max_team_size} members including the leader.</li>
            <li>Duplicate member emails within the same team are not permitted.</li>
            <li>A registration is considered <strong>confirmed</strong> only after email verification and server-side validation succeed.</li>
            <li>Present your official QR registration pass at the check-in desk on event day.</li>
            <li>The organizing committee reserves the right to cancel registrations with inaccurate or plagiarized project information.</li>
          </ul>
        </div>
      </main>
      <Footer event={event} />
    </div>
  );
}
