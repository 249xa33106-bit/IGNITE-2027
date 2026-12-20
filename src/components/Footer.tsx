import Link from "next/link";
import type { EventConfig } from "@/lib/types";

export function Footer({ event }: { event: EventConfig }) {
  return (
    <footer className="mt-auto bg-[#10213A] text-slate-300 border-t border-white/10">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-3">
              <img
                src="/cie-logo.png"
                alt="CIE Logo"
                className="h-9 w-9 rounded-lg object-cover border border-white/10"
              />
              <div className="text-base font-bold text-white tracking-tight">
                {event.name}
              </div>
            </div>
            <p className="mt-3 max-w-md text-sm text-slate-400 leading-relaxed">
              {event.organization}. Bringing student founders, researchers, mentors,
              and investors together to turn ambitious ideas into real ventures.
            </p>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Platform
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/register" className="hover:text-white transition-colors">Team Registration</Link></li>
              <li><Link href="/verify" className="hover:text-white transition-colors">Verify Email</Link></li>
              <li><Link href="/contact" className="hover:text-white transition-colors">Contact & Support</Link></li>
              <li><Link href="/admin/login" className="hover:text-white transition-colors">Admin Portal</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Legal & Info
            </div>
            <ul className="mt-3 space-y-2 text-sm">
              <li><Link href="/privacy" className="hover:text-white transition-colors">Privacy Policy</Link></li>
              <li><Link href="/terms" className="hover:text-white transition-colors">Terms & Conditions</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 border-t border-white/10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div>© {new Date().getFullYear()} {event.organization}. All rights reserved.</div>
          <div>{event.venue}</div>
        </div>
      </div>
    </footer>
  );
}
