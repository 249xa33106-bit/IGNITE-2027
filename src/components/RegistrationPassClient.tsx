"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { jsPDF } from "jspdf";
import {
  CheckCircle2,
  Download,
  Loader2,
  AlertCircle,
  Calendar,
  MapPin,
  Users,
  MessageCircle,
  ExternalLink,
} from "lucide-react";
import type { TeamRecord } from "@/lib/types";

interface PassPayload {
  team: TeamRecord;
  event: {
    name: string;
    organization: string;
    event_date: string | null;
    venue: string;
    contact_email: string;
  };
  qrDataUrl: string | null;
  passActive: boolean;
}

export function RegistrationPassClient({
  registrationId,
  passToken,
}: {
  registrationId: string;
  passToken: string;
}) {
  const [data, setData] = useState<PassPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const qs = passToken ? `?token=${encodeURIComponent(passToken)}` : "";
        const res = await fetch(`/api/registration/${encodeURIComponent(registrationId)}${qs}`);
        const json = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(json.error || "Unable to load registration pass.");
        } else {
          setData(json);
        }
      } catch {
        if (active) setError("Network error while loading registration pass.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [registrationId, passToken]);

  function handleDownloadPdf() {
    if (!data || !data.qrDataUrl) return;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const { team, event, qrDataUrl } = data;

    // Header band
    doc.setFillColor(16, 33, 58);
    doc.rect(0, 0, 595, 110, "F");
    doc.setTextColor(147, 197, 253);
    doc.setFontSize(10);
    doc.text(event.organization.toUpperCase(), 40, 42);
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(22);
    doc.text(event.name, 40, 74);

    // Registration ID badge
    doc.setFillColor(234, 242, 255);
    doc.roundedRect(40, 140, 320, 72, 8, 8, "F");
    doc.setTextColor(30, 64, 175);
    doc.setFontSize(10);
    doc.text("REGISTRATION ID", 58, 166);
    doc.setTextColor(16, 33, 58);
    doc.setFontSize(24);
    doc.text(team.registration_id || registrationId, 58, 196);

    // QR Code
    doc.addImage(qrDataUrl, "PNG", 390, 134, 160, 160);
    doc.setTextColor(100, 116, 139);
    doc.setFontSize(8);
    doc.text("Authorized Organizer Scan Only", 408, 306);

    // Team details
    doc.setTextColor(16, 33, 58);
    doc.setFontSize(14);
    doc.text("Team Details", 40, 250);
    doc.setFontSize(11);
    doc.setTextColor(51, 65, 85);
    doc.text(`Team Name: ${team.team_name}`, 40, 276);
    doc.text(`Project: ${team.project_title}`, 40, 296);
    doc.text(`Category: ${team.category}`, 40, 316);
    doc.text(`Team Leader: ${team.leader_name}`, 40, 336);
    doc.text(`College: ${team.college}`, 40, 356);
    doc.text(`Department / Year: ${team.department} — ${team.academic_year}`, 40, 376);
    doc.text(`Status: ${team.registration_status.toUpperCase()}`, 40, 396);

    // Members list
    doc.setTextColor(16, 33, 58);
    doc.setFontSize(14);
    doc.text("Registered Members", 40, 440);
    let y = 466;
    doc.setFontSize(10.5);
    doc.setTextColor(51, 65, 85);
    for (const m of team.team_members || []) {
      doc.text(
        `• ${m.member_name}${m.is_leader ? " (Leader)" : ""} — ${m.department}, ${m.academic_year}`,
        48,
        y
      );
      y += 20;
    }

    // Footer
    doc.setDrawColor(226, 232, 240);
    doc.line(40, 740, 555, 740);
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text(`Venue: ${event.venue}`, 40, 762);
    doc.text(`Support: ${event.contact_email}`, 40, 778);

    doc.save(`${team.registration_id || registrationId}-pass.pdf`);
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
        <Loader2 className="h-6 w-6 animate-spin text-[#2563EB] mx-auto" />
        <p className="mt-3 text-sm text-slate-500">Loading your registration pass...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-xl border border-red-200 bg-white p-10 text-center">
        <AlertCircle className="h-8 w-8 text-red-500 mx-auto" />
        <h2 className="mt-3 text-lg font-bold text-[#10213A]">Access Denied</h2>
        <p className="mt-2 text-sm text-slate-600">{error || "Pass not found."}</p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-lg bg-[#10213A] px-5 py-2.5 text-sm font-semibold text-white"
        >
          Back to Home
        </Link>
      </div>
    );
  }

  const { team, event, qrDataUrl, passActive } = data;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 flex items-start gap-3">
        <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
        <div>
          <h1 className="text-lg font-bold text-emerald-950">Registration Confirmed</h1>
          <p className="text-sm text-emerald-800 mt-0.5">
            Your team <strong>{team.team_name}</strong> is officially registered for {event.name}. Keep your QR pass handy for check-in.
          </p>
        </div>
      </div>

      {/* Registration Pass Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="bg-[#10213A] px-6 py-5 text-white flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-widest text-blue-300">
              {event.organization}
            </div>
            <div className="text-xl font-bold mt-1">{event.name}</div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
              passActive
                ? "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30"
                : "bg-red-500/20 text-red-200 border border-red-400/30"
            }`}
          >
            {passActive ? "Confirmed Pass" : "Revoked"}
          </span>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
          <div className="md:col-span-7 space-y-4">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Unique Registration ID
              </div>
              <div className="text-3xl font-bold tracking-tight text-[#10213A] mt-1">
                {team.registration_id}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm pt-2">
              <div>
                <div className="text-xs text-slate-500">Team Name</div>
                <div className="font-semibold text-[#10213A]">{team.team_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Category</div>
                <div className="font-semibold text-[#10213A]">{team.category}</div>
              </div>
              <div className="sm:col-span-2">
                <div className="text-xs text-slate-500">Project Title</div>
                <div className="font-semibold text-[#10213A]">{team.project_title}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Team Leader</div>
                <div className="font-medium text-slate-700">{team.leader_name}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Members</div>
                <div className="font-medium text-slate-700 inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {(team.team_members || []).length} registered
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-500">
              {event.event_date && (
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
                  {new Date(event.event_date).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                {event.venue}
              </span>
            </div>
          </div>

          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl bg-[#F7F9FC] border border-slate-200 p-5">
            {qrDataUrl ? (
              <>
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${team.registration_id}`}
                  className="h-44 w-44 rounded-lg bg-white p-2 border border-slate-200"
                />
                <div className="mt-3 text-[11px] text-center text-slate-500">
                  Contains a signed reference only — no personal data embedded.
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-500 text-center py-8">
                QR pass unavailable or revoked.
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#F7F9FC] border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="text-xs font-medium text-slate-600 hover:text-[#10213A]">
            Return to Event Website
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="https://chat.whatsapp.com/JUFquWIL650D9iT8r29J0u?s=cl&p=a&iam=2"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-[#25D366] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1FB858]"
            >
              <MessageCircle className="h-4 w-4" />
              Join WhatsApp Group
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={!qrDataUrl}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              Download PDF Pass
            </button>
          </div>
        </div>
      </div>

      {/* WhatsApp Group Banner */}
      <div className="rounded-xl border border-emerald-200 bg-white p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#25D366]/15 text-[#16A34A]">
            <MessageCircle className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#10213A]">
              Join the Official WhatsApp Group
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Get live event schedules, venue updates, pitch slots, and organizer announcements.
            </p>
          </div>
        </div>
        <a
          href="https://chat.whatsapp.com/JUFquWIL650D9iT8r29J0u?s=cl&p=a&iam=2"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#25D366] bg-[#25D366]/10 px-4 py-2 text-xs font-semibold text-[#15803D] hover:bg-[#25D366] hover:text-white transition-colors"
        >
          Join Group
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>
    </div>
  );
}
