import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const metadata: Metadata = {
  title: "IGNITE 2027 — CIE Startup Day",
  description:
    "Where student ideas become tomorrow's innovations. Official Registration & Management Platform for the Centre for Innovation and Entrepreneurship.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen flex flex-col bg-[#FAFAF7] text-[#172033] antialiased selection:bg-[#EDF3FF] selection:text-[#173B70]">
        {children}
      </body>
    </html>
  );
}
