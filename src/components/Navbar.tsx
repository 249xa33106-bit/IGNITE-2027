"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, ArrowUpRight } from "lucide-react";

interface NavbarProps {
  eventName: string;
  organization: string;
  variant?: "dark" | "light";
}

export function Navbar({ eventName, organization, variant = "light" }: NavbarProps) {
  const [open, setOpen] = useState(false);
  const isDark = variant === "dark";
  const shortName = eventName.split("—")[0]?.trim() || eventName;

  const links = [
    { href: "/#about", label: "About" },
    { href: "/#experiences", label: "Experiences" },
    { href: "/contact", label: "Contact" },
  ];

  return (
    <header
      className={`sticky top-0 z-50 border-b backdrop-blur-md transition-colors ${
        isDark
          ? "bg-[#10213A]/95 border-white/10 text-white"
          : "bg-white/95 border-slate-200/80 text-[#10213A]"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-3 shrink-0 min-w-0 group">
          <img
            src="/cie-logo.png"
            alt="CIE Logo"
            className="h-9 w-9 shrink-0 rounded-lg object-cover shadow-sm border border-white/10"
          />
          <div className="leading-tight min-w-0">
            <div className="text-sm font-bold tracking-tight whitespace-nowrap">{shortName}</div>
            <div
              className={`hidden xl:block text-[11px] font-medium truncate max-w-[260px] ${
                isDark ? "text-slate-300" : "text-slate-500"
              }`}
            >
              {organization}
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-6 shrink-0">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm font-medium whitespace-nowrap transition-colors ${
                isDark
                  ? "text-slate-200 hover:text-white"
                  : "text-slate-600 hover:text-[#10213A]"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3 shrink-0">
          <Link
            href="/admin/login"
            className={`text-xs font-medium whitespace-nowrap px-3 py-2 rounded-md transition-colors ${
              isDark
                ? "text-slate-300 hover:text-white hover:bg-white/10"
                : "text-slate-500 hover:text-[#10213A] hover:bg-slate-100"
            }`}
          >
            Admin Portal
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-semibold text-white transition-all hover:bg-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:ring-offset-2"
          >
            Register Team
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center rounded-md p-2 focus:outline-none"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div
          className={`md:hidden border-t px-4 py-4 space-y-2 ${
            isDark
              ? "bg-[#10213A] border-white/10 text-white"
              : "bg-white border-slate-200 text-[#10213A]"
          }`}
        >
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium hover:bg-slate-500/10"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2 border-t border-slate-200/20 flex flex-col gap-2">
            <Link
              href="/admin/login"
              onClick={() => setOpen(false)}
              className="block rounded-md px-3 py-2 text-sm font-medium opacity-80"
            >
              Admin Portal
            </Link>
            <Link
              href="/register"
              onClick={() => setOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Register Your Team
              <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
