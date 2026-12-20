import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent } from "@/lib/events";
import { RegistrationForm } from "@/components/RegistrationForm";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const event = await getActiveEvent();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
            Team Registration
          </div>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#10213A]">
            Register for {event.name}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Complete all steps below. Your team registration is confirmed only after you verify the team leader&apos;s email address.
          </p>
        </div>

        {event.is_registration_open ? (
          <RegistrationForm event={event} />
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
            <h2 className="text-xl font-bold text-[#10213A]">Registrations Are Closed</h2>
            <p className="mt-2 text-sm text-slate-600">
              For queries, contact{" "}
              <a href={`mailto:${event.contact_email}`} className="text-[#2563EB] hover:underline">
                {event.contact_email}
              </a>
              .
            </p>
          </div>
        )}
      </main>
      <Footer event={event} />
    </div>
  );
}
