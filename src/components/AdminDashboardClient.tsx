"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { jsPDF } from "jspdf";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  Download,
  LogOut,
  Search,
  Settings,
  Users,
  CheckCircle2,
  Clock,
  LayoutDashboard,
  X,
  Mail,
  Ban,
  QrCode,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { AdminUser, AnalyticsSummary, EventConfig, TeamRecord } from "@/lib/types";
import { ACADEMIC_YEARS } from "@/lib/validation";

export function AdminDashboardClient({
  admin,
  initialEvent,
}: {
  admin: AdminUser;
  initialEvent: EventConfig;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"overview" | "registrations" | "settings">("overview");
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");

  // Selected team modal
  const [selectedTeam, setSelectedTeam] = useState<TeamRecord | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Settings form
  const [eventConfig, setEventConfig] = useState<EventConfig>(initialEvent);
  const [savingSettings, setSavingSettings] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set("search", search);
      if (statusFilter) qs.set("status", statusFilter);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (yearFilter) qs.set("year", yearFilter);

      const [aRes, tRes] = await Promise.all([
        fetch("/api/admin/analytics"),
        fetch(`/api/admin/teams?${qs.toString()}`),
      ]);

      if (aRes.ok) setAnalytics(await aRes.json());
      if (tRes.ok) {
        const tJson = await tRes.json();
        setTeams(tJson.teams || []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, categoryFilter, yearFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleLogout() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  function handleExportExcel() {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (categoryFilter) qs.set("category", categoryFilter);
    if (yearFilter) qs.set("year", yearFilter);
    window.location.href = `/api/admin/export?${qs.toString()}`;
  }

  function handleExportAttendance() {
    const qs = new URLSearchParams();
    if (statusFilter) qs.set("status", statusFilter);
    if (categoryFilter) qs.set("category", categoryFilter);
    if (yearFilter) qs.set("year", yearFilter);
    window.location.href = `/api/admin/export-attendance?${qs.toString()}`;
  }

  function handleExportAttendancePdf() {
    const confirmedTeams = teams
      .filter((t) => (statusFilter ? t.registration_status === statusFilter : t.registration_status === "confirmed"))
      .sort((a, b) => (a.registration_id || "").localeCompare(b.registration_id || ""));

    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 32;
    const cols = [
      { label: "Team ID", w: 92 },
      { label: "Team Leader / Member Name", w: 180 },
      { label: "Role", w: 68 },
      { label: "College", w: 165 },
      { label: "Dept / Year", w: 118 },
      { label: "Signature", w: pageW - margin * 2 - (92 + 180 + 68 + 165 + 118) },
    ];

    const drawBanner = () => {
      doc.setFillColor(16, 33, 58);
      doc.rect(0, 0, pageW, 58, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(15);
      doc.setFont("helvetica", "bold");
      doc.text(`${eventConfig.name} — Attendance Sheet`, margin, 28);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(191, 219, 254);
      doc.text(
        `Venue: ${eventConfig.venue}   |   Teams: ${confirmedTeams.length}   |   Generated: ${new Date().toISOString().slice(0, 10)}`,
        margin,
        45
      );
    };

    const drawTableHeader = (yPos: number) => {
      let x = margin;
      doc.setFillColor(37, 99, 235);
      doc.rect(margin, yPos, pageW - margin * 2, 24, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      for (const c of cols) {
        doc.text(c.label, x + 6, yPos + 15);
        x += c.w;
      }
      return yPos + 24;
    };

    drawBanner();
    let y = drawTableHeader(72);

    for (const t of confirmedTeams) {
      const members = Array.isArray(t.team_members) ? [...t.team_members] : [];
      members.sort((a, b) => Number(Boolean(b.is_leader)) - Number(Boolean(a.is_leader)));
      const rows =
        members.length > 0
          ? members.map((m, idx) => ({
              teamId: idx === 0 ? t.registration_id || "PENDING" : "",
              name: m.member_name,
              role: m.is_leader || idx === 0 ? "Leader" : "Teammate",
              college: t.college,
              deptYear: `${m.department || t.department} / ${m.academic_year || t.academic_year}`,
              isLeader: Boolean(m.is_leader) || idx === 0,
            }))
          : [
              {
                teamId: t.registration_id || "PENDING",
                name: t.leader_name,
                role: "Leader",
                college: t.college,
                deptYear: `${t.department} / ${t.academic_year}`,
                isLeader: true,
              },
            ];

      for (const r of rows) {
        const rowH = 28;
        if (y + rowH > pageH - 28) {
          doc.addPage();
          drawBanner();
          y = drawTableHeader(72);
        }

        if (r.isLeader) {
          doc.setFillColor(241, 245, 249);
          doc.rect(margin, y, pageW - margin * 2, rowH, "F");
        }

        doc.setDrawColor(203, 213, 225);
        let x = margin;
        const values = [r.teamId, r.name, r.role, r.college, r.deptYear, ""];
        cols.forEach((c, i) => {
          doc.rect(x, y, c.w, rowH, "S");
          doc.setTextColor(r.isLeader ? 16 : 51, r.isLeader ? 33 : 65, r.isLeader ? 58 : 85);
          doc.setFont("helvetica", r.isLeader && (i === 0 || i === 1) ? "bold" : "normal");
          doc.setFontSize(9);
          if (values[i]) {
            doc.text(values[i], x + 6, y + 17, { maxWidth: c.w - 10 });
          }
          x += c.w;
        });
        y += rowH;
      }
    }

    doc.save(`${eventConfig.id_prefix}-attendance-sheet-${new Date().toISOString().slice(0, 10)}.pdf`);
  }

  async function handleResendConfirmation(teamId: string) {
    setActionBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/resend-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId }),
      });
      const json = await res.json();
      setNotice({ type: res.ok ? "ok" : "err", text: json.message || json.error });
    } finally {
      setActionBusy(false);
    }
  }

  async function handleCancelTeam(teamId: string) {
    const reason = window.prompt("Optional cancellation reason:", "Cancelled by organizer");
    if (reason === null) return;
    setActionBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/teams", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ teamId, status: "cancelled", reason }),
      });
      if (res.ok) {
        setNotice({ type: "ok", text: "Team cancelled and QR pass revoked." });
        setSelectedTeam(null);
        await loadData();
      } else {
        const json = await res.json();
        setNotice({ type: "err", text: json.error || "Failed to cancel team." });
      }
    } finally {
      setActionBusy(false);
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: eventConfig.name,
          tagline: eventConfig.tagline,
          organization: eventConfig.organization,
          description: eventConfig.description,
          event_date: eventConfig.event_date,
          registration_deadline: eventConfig.registration_deadline,
          venue: eventConfig.venue,
          contact_email: eventConfig.contact_email,
          contact_phone: eventConfig.contact_phone,
          min_team_size: Number(eventConfig.min_team_size),
          max_team_size: Number(eventConfig.max_team_size),
          categories: eventConfig.categories,
          is_registration_open: eventConfig.is_registration_open,
          id_prefix: eventConfig.id_prefix,
        }),
      });
      const json = await res.json();
      if (res.ok) {
        setEventConfig(json.event);
        setNotice({ type: "ok", text: "Event settings saved successfully." });
      } else {
        setNotice({ type: "err", text: json.error || "Failed to save settings." });
      }
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F9FC] text-[#182438]">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-4">
            <img
              src="/cie-logo.png"
              alt="CIE Logo"
              className="h-8 w-8 rounded-lg object-cover border border-slate-200"
            />
            <div>
              <div className="text-sm font-bold text-[#10213A]">{eventConfig.name}</div>
              <div className="text-[11px] text-slate-500">
                Admin Portal • {admin.full_name} ({admin.role})
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportAttendancePdf}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#10213A] hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Attendance PDF
            </button>
            <button
              type="button"
              onClick={handleExportAttendance}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10213A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1E3A5F]"
            >
              <Download className="h-3.5 w-3.5" />
              Attendance Excel
            </button>
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Excel
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4 mb-6">
          {[
            { id: "overview", label: "Overview", icon: LayoutDashboard },
            { id: "registrations", label: "Registrations", icon: Users },
            { id: "settings", label: "Event Settings", icon: Settings },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#10213A] text-white"
                    : "text-slate-600 hover:bg-slate-200/60"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={loadData}
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-[#10213A]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>

        {notice && (
          <div
            className={`mb-6 flex items-center justify-between rounded-lg border px-4 py-3 text-sm ${
              notice.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {tab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: "Total Teams", value: analytics?.totalTeams ?? 0, icon: Users },
                { label: "Participants", value: analytics?.totalParticipants ?? 0, icon: Users },
                { label: "Verified Registrations", value: analytics?.verifiedRegistrations ?? 0, icon: CheckCircle2 },
                { label: "Pending Verification", value: analytics?.pendingVerification ?? 0, icon: Clock },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                  <div className="mt-2 text-3xl font-bold tracking-tight text-[#10213A]">
                    {stat.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-sm font-bold text-[#10213A] mb-4">Teams by Department</h2>
                {analytics && analytics.byDepartment.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.byDepartment}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-400">
                    No registration data yet.
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-6">
                <h2 className="text-sm font-bold text-[#10213A] mb-4">Teams by Category</h2>
                {analytics && analytics.byCategory.length > 0 ? (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.byCategory}>
                        <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Bar dataKey="count" fill="#10213A" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="py-16 text-center text-sm text-slate-400">
                    No registration data yet.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* REGISTRATIONS TAB */}
        {tab === "registrations" && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search ID, team, leader, or email..."
                  className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="pending_verification">Pending Verification</option>
                <option value="cancelled">Cancelled</option>
              </select>
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Categories</option>
                {eventConfig.categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <select
                value={yearFilter}
                onChange={(e) => setYearFilter(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">All Years</option>
                {ACADEMIC_YEARS.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-[#F7F9FC] text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3 text-left">Reg ID</th>
                    <th className="px-4 py-3 text-left">Team</th>
                    <th className="px-4 py-3 text-left">Leader</th>
                    <th className="px-4 py-3 text-left">Category</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                        <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                        Loading registrations...
                      </td>
                    </tr>
                  ) : teams.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-slate-400">
                        No teams match your current filters.
                      </td>
                    </tr>
                  ) : (
                    teams.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-semibold text-[#10213A]">
                          {t.registration_id || "PENDING"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#10213A]">{t.team_name}</div>
                          <div className="text-xs text-slate-500 truncate max-w-[200px]">{t.project_title}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{t.leader_name}</div>
                          <div className="text-xs text-slate-500">{t.leader_email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">{t.category}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              t.registration_status === "confirmed"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : t.registration_status === "cancelled"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                            }`}
                          >
                            {t.registration_status.replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedTeam(t)}
                            className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SETTINGS TAB */}
        {tab === "settings" && (
          <form onSubmit={handleSaveSettings} className="max-w-3xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 space-y-5">
            <h2 className="text-lg font-bold text-[#10213A]">Event Configuration</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Event Name</label>
                <input
                  type="text"
                  value={eventConfig.name}
                  onChange={(e) => setEventConfig({ ...eventConfig, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600">Tagline</label>
                <input
                  type="text"
                  value={eventConfig.tagline}
                  onChange={(e) => setEventConfig({ ...eventConfig, tagline: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Venue</label>
                <input
                  type="text"
                  value={eventConfig.venue}
                  onChange={(e) => setEventConfig({ ...eventConfig, venue: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Contact Email</label>
                <input
                  type="email"
                  value={eventConfig.contact_email}
                  onChange={(e) => setEventConfig({ ...eventConfig, contact_email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Min Team Size</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={eventConfig.min_team_size}
                  onChange={(e) => setEventConfig({ ...eventConfig, min_team_size: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Max Team Size</label>
                <input
                  type="number"
                  min={1}
                  max={15}
                  value={eventConfig.max_team_size}
                  onChange={(e) => setEventConfig({ ...eventConfig, max_team_size: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600">Registration ID Prefix</label>
                <input
                  type="text"
                  value={eventConfig.id_prefix}
                  onChange={(e) => setEventConfig({ ...eventConfig, id_prefix: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input
                  id="regOpen"
                  type="checkbox"
                  checked={eventConfig.is_registration_open}
                  onChange={(e) => setEventConfig({ ...eventConfig, is_registration_open: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-[#2563EB]"
                />
                <label htmlFor="regOpen" className="text-sm font-medium text-[#10213A]">
                  Registrations Open
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSettings}
              className="inline-flex items-center gap-2 rounded-lg bg-[#10213A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F] disabled:opacity-60"
            >
              {savingSettings ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Save Settings
            </button>
          </form>
        )}
      </main>

      {/* TEAM DETAIL MODAL */}
      {selectedTeam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <div className="font-mono text-xs font-semibold text-[#2563EB]">
                  {selectedTeam.registration_id || "PENDING VERIFICATION"}
                </div>
                <h2 className="text-xl font-bold text-[#10213A] mt-0.5">
                  {selectedTeam.team_name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTeam(null)}
                className="rounded-md p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm">
              <div>
                <div className="text-xs font-semibold text-slate-500">Project Title</div>
                <div className="font-semibold text-[#10213A]">{selectedTeam.project_title}</div>
                <div className="text-xs text-slate-600 mt-1">{selectedTeam.short_description}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-lg bg-[#F7F9FC] p-3">
                  <div className="text-xs font-semibold text-slate-500">Problem Statement</div>
                  <p className="text-xs text-slate-700 mt-1">{selectedTeam.problem_statement}</p>
                </div>
                <div className="rounded-lg bg-[#F7F9FC] p-3">
                  <div className="text-xs font-semibold text-slate-500">Proposed Solution</div>
                  <p className="text-xs text-slate-700 mt-1">{selectedTeam.proposed_solution}</p>
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-slate-500 mb-2">
                  Team Members ({(selectedTeam.team_members || []).length})
                </div>
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {(selectedTeam.team_members || []).map((m) => (
                    <div key={m.id} className="flex flex-wrap justify-between gap-2 px-3 py-2 text-xs">
                      <span className="font-medium text-[#10213A]">
                        {m.member_name} {m.is_leader ? "(Leader)" : ""}
                      </span>
                      <span className="text-slate-500">
                        {m.member_email} • {m.department} • {m.academic_year}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
              {selectedTeam.registration_id && (
                <Link
                  href={`/registration/${encodeURIComponent(selectedTeam.registration_id)}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-[#10213A] hover:bg-slate-50"
                >
                  <QrCode className="h-3.5 w-3.5" />
                  View QR Pass
                </Link>
              )}
              {selectedTeam.registration_status === "confirmed" && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleResendConfirmation(selectedTeam.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:opacity-60"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Resend Confirmation
                </button>
              )}
              {selectedTeam.registration_status !== "cancelled" && (
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={() => handleCancelTeam(selectedTeam.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                >
                  <Ban className="h-3.5 w-3.5" />
                  Cancel Team
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
