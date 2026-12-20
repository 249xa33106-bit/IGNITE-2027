"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import type { EventConfig } from "@/lib/types";
import { ACADEMIC_YEARS } from "@/lib/validation";

interface MemberInput {
  member_name: string;
  member_email: string;
  department: string;
  academic_year: string;
}

const STEPS = [
  { id: 1, title: "Team & Project" },
  { id: 2, title: "Team Leader" },
  { id: 3, title: "Team Members" },
  { id: 4, title: "Review & Submit" },
];

export function RegistrationForm({ event }: { event: EventConfig }) {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [teamName, setTeamName] = useState("");
  const [projectTitle, setProjectTitle] = useState("");
  const [category, setCategory] = useState(event.categories[0] || "AI & DeepTech");
  const [problemStatement, setProblemStatement] = useState("");
  const [proposedSolution, setProposedSolution] = useState("");
  const [shortDescription, setShortDescription] = useState("");

  const [leaderName, setLeaderName] = useState("");
  const [leaderEmail, setLeaderEmail] = useState("");
  const [leaderPhone, setLeaderPhone] = useState("");
  const [college, setCollege] = useState("");
  const [department, setDepartment] = useState("");
  const [academicYear, setAcademicYear] = useState<string>("3rd Year");

  const initialAdditional = Math.max(0, event.min_team_size - 1);
  const [members, setMembers] = useState<MemberInput[]>(
    Array.from({ length: initialAdditional }, () => ({
      member_name: "",
      member_email: "",
      department: "",
      academic_year: "3rd Year",
    }))
  );

  const [termsAccepted, setTermsAccepted] = useState(false);

  const maxAdditional = Math.max(0, event.max_team_size - 1);
  const minAdditional = Math.max(0, event.min_team_size - 1);

  function addMember() {
    if (members.length >= maxAdditional) return;
    setMembers((prev) => [
      ...prev,
      { member_name: "", member_email: "", department: "", academic_year: "3rd Year" },
    ]);
  }

  function removeMember(index: number) {
    if (members.length <= minAdditional) return;
    setMembers((prev) => prev.filter((_, i) => i !== index));
  }

  function updateMember(index: number, field: keyof MemberInput, value: string) {
    setMembers((prev) =>
      prev.map((m, i) => (i === index ? { ...m, [field]: value } : m))
    );
  }

  function validateStep(current: number): string | null {
    if (current === 1) {
      if (teamName.trim().length < 2) return "Enter a valid team name.";
      if (projectTitle.trim().length < 3) return "Enter a valid project title.";
      if (shortDescription.trim().length < 15) return "Short description must be at least 15 characters.";
      if (problemStatement.trim().length < 20) return "Problem statement must be at least 20 characters.";
      if (proposedSolution.trim().length < 20) return "Proposed solution must be at least 20 characters.";
    }
    if (current === 2) {
      if (leaderName.trim().length < 2) return "Enter the team leader's full name.";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leaderEmail.trim()))
        return "Enter a valid team leader email address.";
      if (!/^[+\d\s\-()]{8,20}$/.test(leaderPhone.trim()))
        return "Enter a valid contact mobile number.";
      if (college.trim().length < 2) return "Enter your college name.";
      if (department.trim().length < 2) return "Enter your department.";
    }
    if (current === 3) {
      const seen = new Set([leaderEmail.trim().toLowerCase()]);
      for (let i = 0; i < members.length; i++) {
        const m = members[i];
        if (m.member_name.trim().length < 2) return `Member #${i + 1}: enter full name.`;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.member_email.trim()))
          return `Member #${i + 1}: enter a valid email address.`;
        if (m.department.trim().length < 2) return `Member #${i + 1}: enter department.`;
        const lower = m.member_email.trim().toLowerCase();
        if (seen.has(lower))
          return `Duplicate email detected: ${m.member_email}. Every team member must use a unique email.`;
        seen.add(lower);
      }
    }
    return null;
  }

  function handleNext() {
    const err = validateStep(step);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setStep((s) => Math.min(4, s + 1));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit() {
    if (!termsAccepted) {
      setError("Please accept the registration terms and declaration before submitting.");
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/teams/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          team_name: teamName,
          project_title: projectTitle,
          category,
          problem_statement: problemStatement,
          proposed_solution: proposedSolution,
          short_description: shortDescription,
          leader_name: leaderName,
          leader_email: leaderEmail,
          leader_phone: leaderPhone,
          college,
          department,
          academic_year: academicYear,
          members,
          terms_accepted: true,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed. Please review your details.");
        setSubmitting(false);
        return;
      }

      router.push(
        `/verify?email=${encodeURIComponent(leaderEmail.trim().toLowerCase())}&sent=${data.emailSent ? "1" : "0"}`
      );
    } catch {
      setError("Network error while submitting registration. Please try again.");
      setSubmitting(false);
    }
  }

  const inputClass =
    "mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#182438] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20";
  const labelClass = "block text-sm font-medium text-[#10213A]";

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Progress Indicator */}
      <div className="border-b border-slate-200 bg-[#F7F9FC] px-6 py-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((s) => {
            const done = step > s.id;
            const active = step === s.id;
            return (
              <div key={s.id} className="flex items-center gap-2.5">
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                    done
                      ? "bg-[#2563EB] text-white"
                      : active
                      ? "bg-[#10213A] text-white"
                      : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : s.id}
                </div>
                <span
                  className={`text-xs font-semibold truncate ${
                    active ? "text-[#10213A]" : done ? "text-[#2563EB]" : "text-slate-500"
                  }`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="p-6 sm:p-8">
        {error && (
          <div className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* STEP 1: TEAM & PROJECT */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Team Name *</label>
                <input
                  type="text"
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. TerraPulse Labs"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Project Category *</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={inputClass}
                >
                  {event.categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Project Title *</label>
              <input
                type="text"
                value={projectTitle}
                onChange={(e) => setProjectTitle(e.target.value)}
                placeholder="e.g. Smart Irrigation Telemetry for Smallholder Farms"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Short Project Description *</label>
              <textarea
                rows={2}
                value={shortDescription}
                onChange={(e) => setShortDescription(e.target.value)}
                placeholder="A concise 1–2 sentence overview of your venture."
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Problem Statement *</label>
              <textarea
                rows={3}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="What specific problem are you solving and who experiences it?"
                className={inputClass}
              />
            </div>

            <div>
              <label className={labelClass}>Proposed Solution *</label>
              <textarea
                rows={3}
                value={proposedSolution}
                onChange={(e) => setProposedSolution(e.target.value)}
                placeholder="How does your product or prototype solve the problem?"
                className={inputClass}
              />
            </div>
          </div>
        )}

        {/* STEP 2: TEAM LEADER */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="rounded-lg bg-[#EAF2FF] border border-blue-100 p-3.5 text-xs text-[#1E40AF]">
              Verification link and OTP will be sent to the team leader&apos;s email address.
            </div>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Leader Full Name *</label>
                <input
                  type="text"
                  value={leaderName}
                  onChange={(e) => setLeaderName(e.target.value)}
                  placeholder="Full name"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Email Address *</label>
                <input
                  type="email"
                  value={leaderEmail}
                  onChange={(e) => setLeaderEmail(e.target.value)}
                  placeholder="you@college.edu"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Mobile Number *</label>
                <input
                  type="tel"
                  value={leaderPhone}
                  onChange={(e) => setLeaderPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>College / Institution *</label>
                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="Your college name"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Department *</label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  placeholder="e.g. Computer Science"
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Academic Year *</label>
                <select
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  className={inputClass}
                >
                  {ACADEMIC_YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: TEAM MEMBERS */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#10213A]">Additional Team Members</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Team size limit: {event.min_team_size}–{event.max_team_size} members including the leader ({leaderName || "Leader"}).
                </p>
              </div>
              {members.length < maxAdditional && (
                <button
                  type="button"
                  onClick={addMember}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#2563EB] px-3.5 py-2 text-xs font-semibold text-[#2563EB] hover:bg-[#EAF2FF] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Member
                </button>
              )}
            </div>

            {members.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                No additional members added. Click &quot;Add Member&quot; to include teammates.
              </div>
            ) : (
              <div className="space-y-4">
                {members.map((m, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-slate-200 bg-[#F7F9FC] p-4"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Member #{idx + 1}
                      </span>
                      {members.length > minAdditional && (
                        <button
                          type="button"
                          onClick={() => removeMember(idx)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className={labelClass}>Full Name *</label>
                        <input
                          type="text"
                          value={m.member_name}
                          onChange={(e) => updateMember(idx, "member_name", e.target.value)}
                          placeholder="Member name"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Email Address *</label>
                        <input
                          type="email"
                          value={m.member_email}
                          onChange={(e) => updateMember(idx, "member_email", e.target.value)}
                          placeholder="member@college.edu"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Department *</label>
                        <input
                          type="text"
                          value={m.department}
                          onChange={(e) => updateMember(idx, "department", e.target.value)}
                          placeholder="Department"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label className={labelClass}>Academic Year *</label>
                        <select
                          value={m.academic_year}
                          onChange={(e) => updateMember(idx, "academic_year", e.target.value)}
                          className={inputClass}
                        >
                          {ACADEMIC_YEARS.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: REVIEW & SUBMIT */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="rounded-lg border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#10213A]">Team & Project</h3>
                <button type="button" onClick={() => setStep(1)} className="text-xs font-semibold text-[#2563EB]">Edit</button>
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div><dt className="text-xs text-slate-500">Team Name</dt><dd className="font-medium">{teamName}</dd></div>
                <div><dt className="text-xs text-slate-500">Category</dt><dd className="font-medium">{category}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Project Title</dt><dd className="font-medium">{projectTitle}</dd></div>
                <div className="sm:col-span-2"><dt className="text-xs text-slate-500">Description</dt><dd className="text-slate-600">{shortDescription}</dd></div>
              </dl>
            </div>

            <div className="rounded-lg border border-slate-200 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#10213A]">Team Leader & Members ({1 + members.length})</h3>
                <button type="button" onClick={() => setStep(2)} className="text-xs font-semibold text-[#2563EB]">Edit</button>
              </div>
              <div className="text-sm">
                <div className="font-medium text-[#10213A]">
                  {leaderName} <span className="text-xs text-[#2563EB]">(Leader)</span>
                </div>
                <div className="text-xs text-slate-500">{leaderEmail} • {leaderPhone} • {college} • {department} ({academicYear})</div>
              </div>
              {members.length > 0 && (
                <ul className="border-t border-slate-100 pt-3 space-y-2">
                  {members.map((m, i) => (
                    <li key={i} className="text-sm flex flex-wrap justify-between gap-2">
                      <span className="font-medium">{m.member_name}</span>
                      <span className="text-xs text-slate-500">{m.member_email} • {m.department} ({m.academic_year})</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <label className="flex items-start gap-3 rounded-lg bg-[#EAF2FF] border border-blue-100 p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-xs text-slate-700 leading-relaxed">
                I confirm that all submitted information is accurate, all team members have consented to participate, and we agree to the{" "}
                <a href="/terms" target="_blank" className="text-[#2563EB] font-semibold hover:underline">
                  Terms & Conditions
                </a>{" "}
                and{" "}
                <a href="/privacy" target="_blank" className="text-[#2563EB] font-semibold hover:underline">
                  Privacy Policy
                </a>
                .
              </span>
            </label>
          </div>
        )}

        {/* Navigation Buttons */}
        <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-6">
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep((s) => Math.max(1, s - 1));
            }}
            disabled={step === 1 || submitting}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>

          {step < 4 ? (
            <button
              type="button"
              onClick={handleNext}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#10213A] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E3A5F]"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                <>
                  Submit & Verify Leader Email
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
