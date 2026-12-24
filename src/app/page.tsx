import Link from "next/link";
import {
  ArrowRight,
  Calendar,
  MapPin,
  Users,
  CheckCircle2,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { getActiveEvent, formatEventDate } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const event = await getActiveEvent();

  const experiences = [
    {
      num: "01",
      title: "The 60-Minute Startup Challenge",
      tag: "Flagship Track",
      description:
        "Teams dissect real-world problems, validate ideas, and pitch prototypes and business models to a panel of mentors and faculty.",
    },
    {
      num: "02",
      title: "3-Minute Pitch Battle",
      tag: "High Intensity",
      description:
        "Rapid-fire elevator pitches with live Q&A. Sharpen your storytelling and prove market clarity in 180 seconds.",
    },
    {
      num: "03",
      title: "Innovation Gallery",
      tag: "Live Showcase",
      description:
        "Hands-on demo stalls where students showcase hardware prototypes, software applications, AI tools, and research-driven products.",
    },
    {
      num: "04",
      title: "Awards and Recognition",
      tag: "Cash Prizes & Mentorship",
      description:
        "Top teams win cash prizes, official CIE recognition, mentorship fast-tracks, and support to carry their ideas forward.",
    },
  ];

  const steps = [
    {
      num: "01",
      title: "Register your team",
      desc: `Submit your project details, team leader profile, and ${event.min_team_size}–${event.max_team_size} members.`,
    },
    {
      num: "02",
      title: "Verify leader email",
      desc: "Confirm ownership via a secure one-time code or verification link.",
    },
    {
      num: "03",
      title: "Receive QR pass",
      desc: "Get your unique registration ID (e.g. IGN-2027-0001) and downloadable PDF pass.",
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar
        eventName={event.name}
        organization={event.organization}
        variant="dark"
      />

      {/* TEXT-ONLY HERO — DEEP NAVY & ELECTRIC BLUE */}
      <section className="relative overflow-hidden bg-[#10213A] bg-arch-grid text-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-blue-200">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                {event.organization}
              </div>

              <h1 className="font-display mt-6 text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl leading-[1.08]">
                {event.name}
              </h1>

              <p className="mt-5 max-w-2xl text-lg text-slate-300 leading-relaxed">
                {event.tagline} {event.description}
              </p>

              <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-sm text-slate-200">
                <div className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-400" />
                  <span>{formatEventDate(event.event_date)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-blue-400" />
                  <span>{event.venue}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-blue-400" />
                  <span>
                    Team size: {event.min_team_size}–{event.max_team_size} members
                  </span>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-4">
                {event.is_registration_open ? (
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-3.5 text-sm font-semibold text-white transition-all hover:bg-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-blue-400 focus:ring-offset-2 focus:ring-offset-[#10213A]"
                  >
                    Register Your Team
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <span className="inline-flex items-center gap-2 rounded-lg bg-slate-700 px-6 py-3.5 text-sm font-semibold text-slate-200">
                    Registrations Closed
                  </span>
                )}
                <Link
                  href="/#experiences"
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Explore Tracks
                </Link>
              </div>
            </div>

            {/* Text-Only Registration Deadline Panel */}
            <div className="lg:col-span-4">
              <div className="rounded-xl border border-blue-400/25 bg-[#0B1729]/80 p-7 sm:p-8">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-blue-300">
                  <Calendar className="h-4 w-4 text-[#2563EB]" />
                  Registration Deadline
                </div>
                <div className="font-display mt-4 text-3xl font-bold tracking-tight text-white">
                  {formatEventDate(event.registration_deadline)}
                </div>
                <div className="mt-3 h-px w-12 bg-[#2563EB]" />
                <p className="mt-4 text-sm text-slate-300 leading-relaxed">
                  Team leader email verification required.
                </p>

                <dl className="mt-6 space-y-3 border-t border-white/10 pt-5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400 uppercase tracking-wider">Event Date</dt>
                    <dd className="font-semibold text-white">{formatEventDate(event.event_date)}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400 uppercase tracking-wider">Venue</dt>
                    <dd className="font-semibold text-white">{event.venue}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-400 uppercase tracking-wider">Team Size</dt>
                    <dd className="font-semibold text-white">
                      {event.min_team_size}–{event.max_team_size} members
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ABOUT CIE SECTION */}
      <section id="about" className="bg-white border-b border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
            <div className="lg:col-span-5">
              <div className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
                About CIE
              </div>
              <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#10213A] sm:text-4xl">
                Built for student founders ready to execute.
              </h2>
            </div>
            <div className="lg:col-span-7 space-y-5 text-base text-slate-600 leading-relaxed">
              <p>
                Hosted by the <strong>{event.organization}</strong>, Startup Day is a
                curated platform for ambitious student teams to move from early-stage
                concepts to pitch-ready innovations.
              </p>
              <p>
                Whether you are building deep-tech software, sustainable hardware, or a
                campus-first solution, this is where you validate your idea, collaborate
                with peers, and learn from mentors and faculty.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4">
                <div className="rounded-lg bg-[#F7F9FC] border border-slate-200 p-4">
                  <CheckCircle2 className="h-5 w-5 text-[#2563EB]" />
                  <div className="mt-2 text-sm font-semibold text-[#10213A]">Verified Entries</div>
                  <div className="mt-1 text-xs text-slate-500">Leader email-verified teams</div>
                </div>
                <div className="rounded-lg bg-[#F7F9FC] border border-slate-200 p-4">
                  <QrCode className="h-5 w-5 text-[#2563EB]" />
                  <div className="mt-2 text-sm font-semibold text-[#10213A]">Smart QR Passes</div>
                  <div className="mt-1 text-xs text-slate-500">Unique team ID & PDF pass</div>
                </div>
                <div className="rounded-lg bg-[#F7F9FC] border border-slate-200 p-4">
                  <ShieldCheck className="h-5 w-5 text-[#2563EB]" />
                  <div className="mt-2 text-sm font-semibold text-[#10213A]">Secure Check-In</div>
                  <div className="mt-1 text-xs text-slate-500">Organizer-verified QR scanning</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* EVENT EXPERIENCES — CLEAN TEXT-ONLY EDITORIAL LIST */}
      <section id="experiences" className="bg-[#F7F9FC]">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
              Event Experiences
            </div>
            <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#10213A] sm:text-4xl">
              Four pillars of Startup Day
            </h2>
          </div>

          <div className="mt-12 divide-y divide-slate-200 border-y border-slate-200">
            {experiences.map((item) => (
              <div
                key={item.num}
                className="grid grid-cols-1 gap-4 py-8 md:grid-cols-12 md:items-baseline md:gap-8 transition-colors hover:bg-white/70 px-2 sm:px-4"
              >
                <div className="md:col-span-2">
                  <span className="font-display text-sm font-bold tracking-widest text-[#2563EB]">
                    {item.num}
                  </span>
                </div>
                <div className="md:col-span-5">
                  <h3 className="font-display text-xl sm:text-2xl font-bold text-[#10213A]">
                    {item.title}
                  </h3>
                  <div className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                    {item.tag}
                  </div>
                </div>
                <div className="md:col-span-5">
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* REGISTRATION PROCESS */}
      <section className="bg-white border-t border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-widest text-[#2563EB]">
                How It Works
              </div>
              <h2 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#10213A]">
                Three steps to confirm your spot
              </h2>
            </div>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
            >
              Start team registration
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-8 md:grid-cols-3">
            {steps.map((s) => (
              <div key={s.num} className="border-t-2 border-[#2563EB] pt-5">
                <div className="text-xs font-bold tracking-widest text-[#2563EB]">
                  STEP {s.num}
                </div>
                <h3 className="mt-2 text-lg font-bold text-[#10213A]">{s.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BAND */}
      <section className="bg-[#EAF2FF] border-t border-blue-100">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#10213A] sm:text-3xl">
              Ready to showcase your startup?
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Registration deadline: {formatEventDate(event.registration_deadline)}.
            </p>
          </div>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 rounded-lg bg-[#10213A] px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F]"
          >
            Register Your Team
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <Footer event={event} />
    </div>
  );
}
