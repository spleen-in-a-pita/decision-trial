"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RotateCcw, ArrowRight, FileText, Users, Loader2 } from "lucide-react";

interface TrialSource {
  id: string;
  caseNumber: string;
  matterName: string;
  coreDilemma: string;
  budgetCapUsd: number;
  judgeRuling: { verdict: string; proceedVotes: number; abandonVotes: number } | null;
  evidenceFiles: Array<{ id: string; fileName: string; byteSize: number }>;
  jurorVerdicts: Array<{ jurorIndex: number; domainName: string; rubricFocus: string }>;
}

export default function AppealKickoffPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [trial, setTrial] = useState<TrialSource | null>(null);
  const [loading, setLoading] = useState(true);
  const [appealReason, setAppealReason] = useState("");
  const [amendedDilemma, setAmendedDilemma] = useState("");
  const [jurors, setJurors] = useState<Array<{ jurorIndex: number; domainName: string; rubricFocus: string }>>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch(`/api/trials/${id}`)
      .then((r) => r.json())
      .then((data: TrialSource) => {
        setTrial(data);
        setAmendedDilemma(data.coreDilemma || "");
        setJurors(data.jurorVerdicts || []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleLaunchAppeal = async (goToIntake: boolean) => {
    if (!appealReason.trim()) {
      alert("Please state the grounds or new constraints for this appeal.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/trials/${id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "APPEAL_TRIAL",
          appealReason: appealReason.trim(),
          amendedDilemma: amendedDilemma.trim(),
          jurors,
          goToIntake,
        }),
      });
      const data = await res.json();
      if (res.ok && data.appealTrialId) {
        router.push(
          goToIntake
            ? `/trials/${data.appealTrialId}/intake`
            : `/trials/${data.appealTrialId}/design`
        );
      } else {
        setSubmitting(false);
      }
    } catch {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
        Loading original trial docket...
      </div>
    );
  }

  if (!trial) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        href={`/trials/${id}/courtroom`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#475569] hover:text-[#0F172A] transition"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Original Courtroom ({trial.caseNumber})</span>
      </Link>

      <div className="bg-white border border-[#E2E8F0] rounded-3xl p-8 shadow-sm space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E2E8F0]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#B45309]">
              <RotateCcw className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-[#0F172A]">
                File Appeal &amp; Initiate Retrial
              </h1>
              <p className="text-xs text-[#475569]">
                Appealing {trial.caseNumber} &bull; Original Ruling:{" "}
                <strong>{trial.judgeRuling?.verdict || "CONCLUDED"}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Appeal Grounds */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Grounds for Appeal (What changed or was overlooked?)
            </label>
            <textarea
              rows={3}
              value={appealReason}
              onChange={(e) => setAppealReason(e.target.value)}
              placeholder="e.g. Strict 15-hour time-box cap added, eliminating runaway opportunity cost..."
              className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
              Amended Dilemma / Proposal Framing
            </label>
            <textarea
              rows={3}
              value={amendedDilemma}
              onChange={(e) => setAmendedDilemma(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
            />
          </div>
        </div>

        {/* Inherited Evidence */}
        <div className="p-4 rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <FileText className="w-4 h-4 text-[#B45309]" />
            <span>Carried-Forward Exhibits ({trial.evidenceFiles.length})</span>
          </div>
          {trial.evidenceFiles.length === 0 ? (
            <p className="text-xs text-[#64748B]">No files attached in original trial. You can add new files in Intake.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {trial.evidenceFiles.map((f) => (
                <span
                  key={f.id}
                  className="text-xs px-2.5 py-1 rounded-lg bg-white border border-[#CBD5E1] text-[#0F172A] font-medium"
                >
                  {f.fileName}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Pre-populated Jury Panel (Editable before launch) */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F172A]">
            <Users className="w-4 h-4 text-[#15803D]" />
            <span>Pre-Populated Jury Panel (Editable)</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto pr-1">
            {jurors.map((j, idx) => (
              <div key={j.jurorIndex} className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1">
                <input
                  type="text"
                  value={j.domainName}
                  onChange={(e) => {
                    const copy = [...jurors];
                    copy[idx] = { ...copy[idx], domainName: e.target.value };
                    setJurors(copy);
                  }}
                  className="w-full px-2 py-1 rounded border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A]"
                />
                <input
                  type="text"
                  value={j.rubricFocus}
                  onChange={(e) => {
                    const copy = [...jurors];
                    copy[idx] = { ...copy[idx], rubricFocus: e.target.value };
                    setJurors(copy);
                  }}
                  className="w-full px-2 py-1 rounded border border-[#E2E8F0] bg-white text-[11px] text-[#475569]"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-end gap-3">
          <button
            onClick={() => handleLaunchAppeal(true)}
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition"
          >
            Open Appeal in Intake (Add Files / Chat)
          </button>
          <button
            onClick={() => handleLaunchAppeal(false)}
            disabled={submitting}
            className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <span>Create Appeal &amp; Review Flow</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
