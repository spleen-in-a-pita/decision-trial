"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Trash2,
  Gavel,
  Users,
  GitBranch,
  Save,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
} from "lucide-react";

interface StageItem {
  id?: string;
  stepOrder: number;
  stageKey: string;
  displayName: string;
  agentRole: string;
  description: string | null;
}

interface JurorItem {
  id?: string;
  jurorIndex: number;
  domainName: string;
  rubricFocus: string;
}

interface TrialDetail {
  id: string;
  caseNumber: string;
  matterName: string;
  coreDilemma: string;
  status: string;
  budgetCapUsd: number;
  stages: StageItem[];
  jurorVerdicts: JurorItem[];
}

export default function FlowDesignPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [trial, setTrial] = useState<TrialDetail | null>(null);
  const [stages, setStages] = useState<StageItem[]>([]);
  const [jurors, setJurors] = useState<JurorItem[]>([]);
  const [budgetCapUsd, setBudgetCapUsd] = useState("2.00");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [initializing, setInitializing] = useState(false);
  const [startingTrial, setStartingTrial] = useState(false);

  // Modals
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showSealModal, setShowSealModal] = useState(false);

  const loadTrial = useCallback(async () => {
    try {
      const res = await fetch(`/api/trials/${id}`);
      if (!res.ok) return;
      const data: TrialDetail = await res.json();
      setTrial(data);
      setBudgetCapUsd(String(data.budgetCapUsd ?? 2.0));

      // If stages/jurors empty, initialize via Bailiff
      if (data.stages.length === 0) {
        setInitializing(true);
        await fetch(`/api/trials/${id}/execute`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "SEAL_INTAKE_AND_INIT_FLOW" }),
        });
        const refreshed = await fetch(`/api/trials/${id}`);
        const refreshedData: TrialDetail = await refreshed.json();
        setTrial(refreshedData);
        setStages(refreshedData.stages);
        setJurors(refreshedData.jurorVerdicts);
        setInitializing(false);
      } else {
        setStages(data.stages);
        setJurors(data.jurorVerdicts);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTrial();
  }, [loadTrial]);

  const persistDesign = async (nextStages: StageItem[], nextJurors: JurorItem[], nextBudget = budgetCapUsd) => {
    setSaving(true);
    try {
      await fetch(`/api/trials/${id}/design`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stages: nextStages,
          jurors: nextJurors,
          budgetCapUsd: parseFloat(nextBudget) || 2.0,
        }),
      });
    } finally {
      setSaving(false);
    }
  };

  const moveStage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= stages.length) return;
    const copy = [...stages];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    const reordered = copy.map((s, i) => ({ ...s, stepOrder: i + 1 }));
    setStages(reordered);
    persistDesign(reordered, jurors);
  };

  const addCustomStage = (role: "witness" | "defence" | "prosecution") => {
    const labelMap: Record<string, { key: string; name: string; desc: string }> = {
      witness: {
        key: `expert_witness_${Date.now()}`,
        name: "Expert Witness Testimony",
        desc: "Neutral empirical witness clarifying technical feasibility or market benchmarks.",
      },
      defence: {
        key: `defence_supplement_${Date.now()}`,
        name: "Defence Supplemental Brief",
        desc: "Additional pro-thesis evidence presentation.",
      },
      prosecution: {
        key: `prosecution_surrebuttal_${Date.now()}`,
        name: "Prosecution Sur-Rebuttal",
        desc: "Follow-up cross-examination of Defence rebuttal claims.",
      },
    };
    const meta = labelMap[role];
    const juryIdx = stages.findIndex((s) => s.agentRole === "juror");
    const insertIdx = juryIdx >= 0 ? juryIdx : stages.length;

    const copy = [...stages];
    copy.splice(insertIdx, 0, {
      stepOrder: insertIdx + 1,
      stageKey: meta.key,
      displayName: meta.name,
      agentRole: role,
      description: meta.desc,
    });
    const reordered = copy.map((s, i) => ({ ...s, stepOrder: i + 1 }));
    setStages(reordered);
    persistDesign(reordered, jurors);
  };

  const removeStage = (index: number) => {
    const target = stages[index];
    if (target.agentRole === "juror" || target.agentRole === "judge") return;
    const copy = stages.filter((_, i) => i !== index).map((s, i) => ({ ...s, stepOrder: i + 1 }));
    setStages(copy);
    persistDesign(copy, jurors);
  };

  const updateJuror = (index: number, field: "domainName" | "rubricFocus", val: string) => {
    const copy = [...jurors];
    copy[index] = { ...copy[index], [field]: val };
    setJurors(copy);
  };

  const handleReturnToIntake = async () => {
    setShowReturnModal(false);
    await fetch(`/api/trials/${id}/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RETURN_TO_INTAKE" }),
    });
    router.push(`/trials/${id}/intake`);
  };

  const handleCallCourtToOrder = async () => {
    setShowSealModal(false);
    setStartingTrial(true);
    try {
      await persistDesign(stages, jurors);
      const res = await fetch(`/api/trials/${id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "START_TRIAL" }),
      });
      if (res.ok) {
        router.push(`/trials/${id}/courtroom`);
      } else {
        setStartingTrial(false);
      }
    } catch {
      setStartingTrial(false);
    }
  };

  const handleScrapDraft = async () => {
    if (!window.confirm(`Scrap draft ${trial?.caseNumber}? This permanently deletes the draft.`)) return;
    await fetch(`/api/trials/${id}`, { method: "DELETE" });
    router.push("/");
  };

  if (loading || initializing) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#B45309] mx-auto" />
        <h2 className="text-sm font-bold text-[#0F172A]">
          Bailiff is Designing the Trial Sequence &amp; Impaneling 12 Jurors...
        </h2>
        <p className="text-xs text-[#475569]">
          Synthesizing baseline dossier to propose tailored evaluation disciplines.
        </p>
      </div>
    );
  }

  if (!trial) return null;

  return (
    <div className="space-y-6">
      {/* TOP WORKSPACE HEADER */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
              {trial.caseNumber}
            </span>
            <span className="text-xs text-[#475569] font-medium">
              Step 2 of Intake &rarr; Flow Design &amp; Jury Impaneling
            </span>
            <span className="text-[11px] font-semibold text-[#15803D] flex items-center gap-1 ml-2">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {saving ? "Saving..." : "Autosaved"}
            </span>
          </div>
          <h1 className="text-lg font-bold text-[#0F172A]">{trial.matterName}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowReturnModal(true)}
            className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Intake</span>
          </button>

          <button
            onClick={handleScrapDraft}
            className="px-3 py-2 rounded-xl text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] transition flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Scrap Draft</span>
          </button>

          <Link
            href="/"
            className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Draft &amp; Exit</span>
          </Link>

          <button
            onClick={() => setShowSealModal(true)}
            disabled={startingTrial}
            className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2"
          >
            <Gavel className="w-4 h-4 text-[#FDE68A]" />
            <span>{startingTrial ? "Convening Court..." : "Call Court to Order & Seal Docket"}</span>
          </button>
        </div>
      </div>

      {/* MAIN GRID: STAGE GRAPH (LEFT) + 12 JURORS (RIGHT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* DYNAMIC STAGE SEQUENCE GRAPH */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-[#B45309]" />
              <h2 className="text-sm font-bold text-[#0F172A]">Dynamic Trial Sequence</h2>
            </div>
            <span className="text-xs font-semibold text-[#64748B]">{stages.length} Stages</span>
          </div>

          <p className="text-xs text-[#475569]">
            The Bailiff proposed this procedure. Reorder stages or insert Expert Witness / Rebuttal steps before sealing the docket.
          </p>

          <div className="space-y-2.5">
            {stages.map((st, idx) => {
              const isLockedCore = st.agentRole === "juror" || st.agentRole === "judge";
              return (
                <div
                  key={st.stageKey + idx}
                  className="p-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#0F172A] text-white text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <input
                        type="text"
                        value={st.displayName}
                        onChange={(e) => {
                          const copy = [...stages];
                          copy[idx] = { ...copy[idx], displayName: e.target.value };
                          setStages(copy);
                        }}
                        onBlur={() => persistDesign(stages, jurors)}
                        className="text-xs font-bold text-[#0F172A] bg-transparent border-b border-transparent focus:border-[#0F172A] focus:outline-none w-full"
                      />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#B45309] block mt-0.5">
                        Role: {st.agentRole}
                      </span>
                      {st.description && (
                        <p className="text-[11px] text-[#475569] mt-1">{st.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => moveStage(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 text-[#475569]"
                      title="Move up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveStage(idx, 1)}
                      disabled={idx === stages.length - 1}
                      className="p-1 rounded hover:bg-[#E2E8F0] disabled:opacity-30 text-[#475569]"
                      title="Move down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    {!isLockedCore && (
                      <button
                        onClick={() => removeStage(idx)}
                        className="p-1 rounded hover:bg-[#FEE2E2] text-[#64748B] hover:text-[#B91C1C]"
                        title="Remove stage"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Insert Custom Stages */}
          <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block">
              Insert Additional Stage:
            </span>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => addCustomStage("witness")}
                className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Expert Witness</span>
              </button>
              <button
                onClick={() => addCustomStage("prosecution")}
                className="px-3 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Prosecution Sur-Rebuttal</span>
              </button>
            </div>
          </div>

          {/* Trial Budget Cap */}
          <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold text-[#0F172A] block">Trial Budget Ceiling</span>
              <span className="text-[11px] text-[#64748B]">Hard stop guardrail (USD)</span>
            </div>
            <input
              type="number"
              step="0.25"
              min="0.10"
              value={budgetCapUsd}
              onChange={(e) => setBudgetCapUsd(e.target.value)}
              onBlur={() => persistDesign(stages, jurors, budgetCapUsd)}
              className="w-24 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold text-[#0F172A] text-right"
            />
          </div>
        </section>

        {/* TAILORED 12-JUROR PANEL */}
        <section className="lg:col-span-7 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E2E8F0]">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#15803D]" />
              <h2 className="text-sm font-bold text-[#0F172A]">
                Impaneled Jury Roster (12 Blind Domain Evaluators)
              </h2>
            </div>
            <span className="text-xs text-[#64748B]">Click any field to customize</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {jurors.map((j, idx) => (
              <div
                key={j.jurorIndex}
                className="p-3.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                    Seat #{j.jurorIndex}
                  </span>
                </div>
                <input
                  type="text"
                  value={j.domainName}
                  onChange={(e) => updateJuror(idx, "domainName", e.target.value)}
                  onBlur={() => persistDesign(stages, jurors)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-bold text-[#0F172A]"
                />
                <textarea
                  rows={2}
                  value={j.rubricFocus}
                  onChange={(e) => updateJuror(idx, "rubricFocus", e.target.value)}
                  onBlur={() => persistDesign(stages, jurors)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] bg-white text-[11px] text-[#475569]"
                />
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* RETURN TO INTAKE WARNING MODAL */}
      {showReturnModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#B45309]">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h3 className="text-base font-bold text-[#0F172A]">Return to Bailiff Intake?</h3>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Returning to the Intake Chamber allows you to add new files or answer further discovery questions. When you advance back to Flow Design, the Bailiff will re-synthesize the baseline dossier, which may trigger a new LLM call and incur additional token usage.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowReturnModal(false)}
                className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Stay in Flow Design
              </button>
              <button
                onClick={handleReturnToIntake}
                className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold"
              >
                Reopen Intake
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SEAL DOCKET & CALL COURT TO ORDER CONFIRMATION MODAL */}
      {showSealModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center gap-3 text-[#0F172A]">
              <ShieldAlert className="w-6 h-6 text-[#B45309] shrink-0" />
              <h3 className="text-base font-bold">Seal Case Docket &amp; Convene Trial?</h3>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              Calling the court to order will <strong>permanently seal</strong> your baseline dossier, stage pipeline, and 12-juror roster for this trial. No additional evidence or edits can be introduced until the Magistrate delivers the final decree (new facts can be submitted later via an Appeal).
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setShowSealModal(false)}
                className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569]"
              >
                Review Further
              </button>
              <button
                onClick={handleCallCourtToOrder}
                className="px-5 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold flex items-center gap-1.5"
              >
                <Gavel className="w-3.5 h-3.5 text-[#FDE68A]" />
                <span>Seal Docket &amp; Commence</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
