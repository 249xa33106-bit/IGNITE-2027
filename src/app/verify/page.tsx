import { Suspense } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent } from "@/lib/events";
import { VerifyEmailClient } from "@/components/VerifyEmailClient";

export const dynamic = "force-dynamic";

export default async function VerifyPage() {
  const event = await getActiveEvent();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-lg px-4 py-16 sm:px-6">
        <Suspense fallback={<div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading verification...</div>}>
          <VerifyEmailClient />
        </Suspense>
      </main>
      <Footer event={event} />
    </div>
  );
}
