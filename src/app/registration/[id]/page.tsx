import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent } from "@/lib/events";
import { RegistrationPassClient } from "@/components/RegistrationPassClient";

export const dynamic = "force-dynamic";

export default async function RegistrationSuccessPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const [{ id }, { token }, event] = await Promise.all([
    params,
    searchParams,
    getActiveEvent(),
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
        <RegistrationPassClient registrationId={id} passToken={token || ""} />
      </main>
      <Footer event={event} />
    </div>
  );
}
