import type { Metadata } from "next";
import Link from "next/link";
import { Scale, ScrollText, Activity, Settings, Plus } from "lucide-react";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/500.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "The Tribunal | Decision Trial Courtroom",
  description: "Adversarial multi-agent decision court running locally on your machine.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F8F9FA] text-[#0F172A] antialiased">
        <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            {/* Brand Logo */}
            <Link href="/" className="flex items-center gap-3 group shrink-0">
              <div className="w-10 h-10 rounded-xl bg-[#0F172A] flex items-center justify-center text-[#FDE68A] shadow-sm group-hover:bg-[#1E293B] transition-colors">
                <Scale className="w-5 h-5" />
              </div>
              <div>
                <div className="font-bold text-sm tracking-tight text-[#0F172A] flex items-center gap-2">
                  <span>THE TRIBUNAL</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
                    Local Court
                  </span>
                </div>
                <span className="text-[11px] text-[#475569] block -mt-0.5">
                  Adversarial Decision Engine
                </span>
              </div>
            </Link>

            {/* Primary Navigation */}
            <nav className="flex items-center gap-1 sm:gap-2">
              <Link
                href="/"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition flex items-center gap-1.5"
              >
                <ScrollText className="w-4 h-4" />
                <span>Grand Docket</span>
              </Link>
              <Link
                href="/observability"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition flex items-center gap-1.5"
              >
                <Activity className="w-4 h-4" />
                <span>Observability</span>
              </Link>
              <Link
                href="/settings"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition flex items-center gap-1.5"
              >
                <Settings className="w-4 h-4" />
                <span>Settings</span>
              </Link>
            </nav>

            {/* New Trial Action */}
            <div className="flex items-center gap-3 shrink-0">
              <Link
                href="/trials/new"
                className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>New Decision Trial</span>
              </Link>
            </div>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {children}
        </main>
      </body>
    </html>
  );
}
