import Link from "next/link";
import { ShieldAlert, CheckCircle2, XCircle } from "lucide-react";
import { getAuthenticatedAdmin } from "@/lib/auth";
import { createSupabaseAdminClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { Navbar } from "@/components/Navbar";
import { getActiveEvent } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function VerifyPassPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const [{ token }, event, admin] = await Promise.all([
    params,
    getActiveEvent(),
    getAuthenticatedAdmin(),
  ]);

  if (!admin) {
    return (
      <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
        <Navbar eventName={event.name} organization={event.organization} />
        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
            <ShieldAlert className="h-10 w-10 text-[#2563EB] mx-auto" />
            <h1 className="mt-4 text-xl font-bold text-[#10213A]">
              Organizer Login Required
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              For participant privacy, QR passes can only be verified by authorized event administrators.
            </p>
            <Link
              href={`/admin/login?next=${encodeURIComponent(`/verify-pass/${token}`)}`}
              className="mt-6 inline-block w-full rounded-lg bg-[#10213A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E3A5F]"
            >
              Sign In to Admin Portal
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!isSupabaseConfigured()) {
    return <div className="p-10 text-center text-sm">Supabase is not configured.</div>;
  }

  const supabase = createSupabaseAdminClient();
  const { data: pass } = await supabase
    .from("registration_passes")
    .select("id, registration_id, is_active, revoked_reason, team_id")
    .eq("pass_token", token)
    .maybeSingle();

  const team = pass
    ? (
        await supabase
          .from("teams")
          .select("team_name, registration_id, leader_name, project_title, category, college, department, academic_year, registration_status, team_members(id)")
          .eq("id", pass.team_id)
          .single()
      ).data
    : null;

  const isValid = Boolean(pass?.is_active && team?.registration_status === "confirmed");

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <Navbar eventName={event.name} organization={event.organization} />
      <main className="mx-auto w-full max-w-lg px-4 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          {isValid && team ? (
            <>
              <div className="flex items-center gap-3 text-emerald-700">
                <CheckCircle2 className="h-8 w-8" />
                <div>
                  <h1 className="text-xl font-bold">Valid Registration Pass</h1>
                  <p className="text-xs text-emerald-600">Verified by {admin.full_name}</p>
                </div>
              </div>
              <dl className="mt-6 space-y-3 border-t border-slate-200 pt-5 text-sm">
                <div className="flex justify-between"><dt className="text-slate-500">Registration ID</dt><dd className="font-bold text-[#10213A]">{team.registration_id}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Team Name</dt><dd className="font-semibold">{team.team_name}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Team Leader</dt><dd>{team.leader_name}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Members</dt><dd>{Array.isArray(team.team_members) ? team.team_members.length : 0}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Category</dt><dd>{team.category}</dd></div>
                <div className="flex justify-between"><dt className="text-slate-500">Status</dt><dd className="font-semibold text-emerald-700 uppercase text-xs">{team.registration_status}</dd></div>
              </dl>
            </>
          ) : (
            <div className="text-center py-4">
              <XCircle className="h-10 w-10 text-red-500 mx-auto" />
              <h1 className="mt-3 text-xl font-bold text-[#10213A]">Invalid or Revoked Pass</h1>
              <p className="mt-2 text-sm text-slate-600">
                {pass?.revoked_reason || "This QR code does not match an active confirmed registration."}
              </p>
            </div>
          )}

          <Link
            href="/admin"
            className="mt-6 block w-full rounded-lg border border-slate-300 px-4 py-2.5 text-center text-sm font-semibold text-[#10213A] hover:bg-slate-50"
          >
            Back to Admin Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
