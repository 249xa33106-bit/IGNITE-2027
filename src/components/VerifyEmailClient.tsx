"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MailCheck, AlertCircle, Loader2, RefreshCw, ShieldCheck } from "lucide-react";

export function VerifyEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const urlToken = searchParams.get("token") || "";
  const sentFlag = searchParams.get("sent");

  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState("");
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(
    sentFlag === "1"
      ? "We sent a 6-digit verification code and link to your team leader email."
      : sentFlag === "0"
      ? "Your registration is saved, but the email could not be sent automatically. Click Resend Code below or contact the organizer."
      : null
  );

  useEffect(() => {
    if (!urlToken) return;
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/email/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token: urlToken }),
        });
        const data = await res.json();
        if (!active) return;
        if (!res.ok) {
          setError(data.error || "Verification link is invalid or expired.");
          setLoading(false);
          return;
        }
        router.replace(
          `/registration/${encodeURIComponent(data.registrationId)}?token=${encodeURIComponent(data.passToken)}`
        );
      } catch {
        if (active) {
          setError("Network error while verifying link.");
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [urlToken, router]);

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.trim() || !/^\d{6}$/.test(otp.trim())) {
      setError("Enter your team leader email and the 6-digit verification code.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/email/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: otp.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Verification failed.");
        setLoading(false);
        return;
      }
      router.push(
        `/registration/${encodeURIComponent(data.registrationId)}?token=${encodeURIComponent(data.passToken)}`
      );
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleResend() {
    if (!email.trim()) {
      setError("Enter your team leader email address first.");
      return;
    }
    setResending(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/email/send-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not resend verification code.");
      } else {
        setMessage(data.message || "Verification email sent.");
      }
    } catch {
      setError("Network error while resending email.");
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EAF2FF] text-[#2563EB]">
        <MailCheck className="h-6 w-6" />
      </div>
      <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#10213A]">
        Verify Your Email
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Your team registration is <strong>pending verification</strong>. Enter the 6-digit code sent to the team leader&apos;s inbox to confirm your registration and unlock your QR pass.
      </p>

      {error && (
        <div className="mt-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {message && !error && (
        <div className="mt-5 flex items-start gap-2 rounded-lg border border-blue-200 bg-[#EAF2FF] p-3 text-sm text-[#1E40AF]">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{message}</span>
        </div>
      )}

      <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-[#10213A]">
            Team Leader Email
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#10213A]">
            6-Digit Verification Code
          </label>
          <input
            type="text"
            inputMode="numeric"
            maxLength={6}
            required
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            placeholder="123456"
            className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-center text-xl font-bold tracking-[0.35em] text-[#10213A] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Verifying...
            </>
          ) : (
            "Verify & Confirm Registration"
          )}
        </button>
      </form>

      <div className="mt-6 border-t border-slate-200 pt-5 flex items-center justify-between text-xs text-slate-500">
        <span>Didn&apos;t receive the code?</span>
        <button
          type="button"
          onClick={handleResend}
          disabled={resending}
          className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#1D4ED8] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`} />
          Resend Code
        </button>
      </div>
    </div>
  );
}
