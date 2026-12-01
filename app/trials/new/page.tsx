"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Scale, ArrowRight, ArrowLeft, DollarSign } from "lucide-react";

export default function NewTrialPage() {
  const router = useRouter();
  const [matterName, setMatterName] = useState("");
  const [coreDilemma, setCoreDilemma] = useState("");
  const [budgetCapUsd, setBudgetCapUsd] = useState("2.00");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matterName.trim() || !coreDilemma.trim()) {
      setError("Please enter both a Matter Title and the Core Dilemma.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          matterName: matterName.trim(),
          coreDilemma: coreDilemma.trim(),
          budgetCapUsd: parseFloat(budgetCapUsd) || 2.0,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to initiate trial");
      }

      const trial = await res.json();
      router.push(`/trials/${trial.id}/intake`);
    } catch (err: any) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Grand Docket</span>
      </Link>

      <div className="bg-white border border-[#E2E8F0] rounded-3xl p-8 shadow-sm space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
          <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#B45309]">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              Initiate New Decision Trial
            </h1>
            <p className="text-xs text-[#475569]">
              Frame the strategic question before entering the Bailiff Intake Chamber.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-[#FEE2E2] border border-[#FCA5A5] text-xs font-semibold text-[#B91C1C]">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Matter Title
            </label>
            <input
              type="text"
              value={matterName}
              onChange={(e) => setMatterName(e.target.value)}
              placeholder="e.g. Launch Paid Tier for CareerOS or Keep Free?"
              className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Core Dilemma &amp; Framing Question
            </label>
            <textarea
              rows={4}
              value={coreDilemma}
              onChange={(e) => setCoreDilemma(e.target.value)}
              placeholder="Describe the core decision the Defence will advocate FOR and the Prosecution will argue AGAINST..."
              className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Trial Budget Ceiling (USD)
            </label>
            <div className="relative max-w-xs">
              <DollarSign className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="number"
                step="0.25"
                min="0.10"
                value={budgetCapUsd}
                onChange={(e) => setBudgetCapUsd(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
              />
            </div>
            <p className="text-[11px] text-[#64748B] mt-1">
              Execution automatically pauses if live spend reaches this guardrail.
            </p>
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex items-center justify-end gap-3">
            <Link
              href="/"
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-[#475569] hover:bg-[#F1F5F9] transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
            >
              <span>{submitting ? "Opening Intake Chamber..." : "Enter Bailiff Intake Chamber"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
