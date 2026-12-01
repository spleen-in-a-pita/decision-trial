"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  Scale,
  Shield,
  Swords,
  Users,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Activity,
  Lock,
  Brain,
  Play,
  Loader2,
  X,
  Briefcase,
  Cpu,
  Clock,
  ArrowRight,
  Eye,
} from "lucide-react";

interface ReasoningTrace {
  id: string;
  agentRole: string;
  thinkingProcess: string | null;
  decisiveFactors: string | null;
  counterFactual: string | null;
  uncertainties: string | null;
  evidenceCitations: string | null;
  rawPromptPayload: string | null;
  modelName: string | null;
}

interface JurorVerdict {
  id: string;
  jurorIndex: number;
  domainName: string;
  rubricFocus: string;
  verdict: string | null;
  confidenceScore: number | null;
  reasoningMarkdown: string | null;
  contextSha256: string | null;
  sealed: boolean;
  reasoningTrace: ReasoningTrace | null;
}

interface TrialStage {
  id: string;
  stepOrder: number;
  stageKey: string;
  displayName: string;
  agentRole: string;
  status: string;
  outputContent: string | null;
  executionMs: number | null;
  contextSha256: string | null;
  reasoningLogs: ReasoningTrace[];
}

interface TokenLedgerEntry {
  id: string;
  agentRole: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  latencyMs: number;
  status: string;
  startedAt: string;
  timestamp: string;
}

interface TrialDetail {
  id: string;
  caseNumber: string;
  matterName: string;
  coreDilemma: string;
  status: string;
  currentStep: number;
  version: number;
  parentTrialId: string | null;
  appealReason: string | null;
  baselineDossier: string | null;
  totalTokens: number;
  totalCostUsd: number;
  budgetCapUsd: number;
  updatedAt: string;
  evidenceFiles: Array<{ id: string; fileName: string; fileType: string; byteSize: number }>;
  stages: TrialStage[];
  jurorVerdicts: JurorVerdict[];
  judgeRuling: {
    verdict: string;
    proceedVotes: number;
    abandonVotes: number;
    decreeMarkdown: string;
    bindingConditions: string | null;
  } | null;
  parentTrial: {
    id: string;
    caseNumber: string;
    matterName: string;
    judgeRuling: { verdict: string; proceedVotes: number; abandonVotes: number } | null;
    jurorVerdicts: JurorVerdict[];
  } | null;
  childTrials: Array<{ id: string; caseNumber: string; status: string }>;
  tokenLedger: TokenLedgerEntry[];
}

interface ModalSelection {
  title: string;
  roleTag: string;
  statusBadge: string;
  statusTone: "proceed" | "abandon" | "neutral";
  statement: string;
  trace: ReasoningTrace | null;
  contextSha256: string | null;
}

export default function CourtroomPage() {
  const { id } = useParams<{ id: string }>();

  const [trial, setTrial] = useState<TrialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedStep, setSelectedStep] = useState<number>(1);
  const [userPickedStep, setUserPickedStep] = useState(false);

  // Inspection Modal
  const [modalData, setModalData] = useState<ModalSelection | null>(null);
  const [modalTab, setModalTab] = useState<"statement" | "cognitive" | "airgap">("statement");
  const [showRawPrompt, setShowRawPrompt] = useState(false);

  // Evidence Dossier Drawer
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);

  // Stenographer Drawer
  const [stenoOpen, setStenoOpen] = useState(true);
  const [liveEvents, setLiveEvents] = useState<Array<{ type: string; message: string; timestamp: string }>>([]);
  const [budgetPausedMsg, setBudgetPausedMsg] = useState("");
  const [resuming, setResuming] = useState(false);

  const loadTrial = useCallback(async () => {
    try {
      const res = await fetch(`/api/trials/${id}`);
      if (!res.ok) return;
      const data: TrialDetail = await res.json();
      setTrial(data);

      if (!userPickedStep) {
        if (data.status === "CONCLUDED" || data.status === "APPEALED") {
          setSelectedStep(data.stages.length || 5);
        } else {
          setSelectedStep(data.currentStep || 1);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id, userPickedStep]);

  useEffect(() => {
    loadTrial();
  }, [loadTrial]);

  // Connect to SSE stream and periodic refresh while trial is ACTIVE
  useEffect(() => {
    if (!trial || trial.status !== "ACTIVE") return;

    const evtSource = new EventSource(`/api/trials/${id}/stream`);
    evtSource.onmessage = (e) => {
      try {
        const payload = JSON.parse(e.data);
        if (payload.message) {
          setLiveEvents((prev) => [payload, ...prev].slice(0, 30));
        }
        if (payload.type === "BUDGET_PAUSED") {
          setBudgetPausedMsg(payload.message);
        }
        loadTrial();
      } catch {}
    };

    const poll = setInterval(() => {
      loadTrial();
    }, 2500);

    return () => {
      evtSource.close();
      clearInterval(poll);
    };
  }, [trial?.status, id, loadTrial]);

  const handleResumeTrial = async (raiseCapBy?: number) => {
    setResuming(true);
    setBudgetPausedMsg("");
    try {
      if (raiseCapBy && trial) {
        await fetch(`/api/trials/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ budgetCapUsd: trial.budgetCapUsd + raiseCapBy }),
        });
      }
      await fetch(`/api/trials/${id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "RESUME_TRIAL" }),
      });
      await loadTrial();
    } finally {
      setResuming(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
        Loading Courtroom Chamber...
      </div>
    );
  }

  if (!trial) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
        <p className="text-sm font-bold text-[#0F172A]">Trial record not found.</p>
        <Link href="/" className="text-xs font-bold text-[#B45309] hover:underline">
          Return to Grand Docket
        </Link>
      </div>
    );
  }

  // Active stage context for morphing courtroom emphasis
  const currentViewedStage =
    trial.stages.find((s) => s.stepOrder === selectedStep) || trial.stages[0];
  const activeRole = currentViewedStage?.agentRole || "defence";

  const defenceStages = trial.stages.filter((s) => s.agentRole === "defence");
  const prosecutionStages = trial.stages.filter((s) => s.agentRole === "prosecution");
  const witnessStages = trial.stages.filter((s) => s.agentRole === "witness");
  const juryStage = trial.stages.find((s) => s.agentRole === "juror");
  const judgeStage = trial.stages.find((s) => s.agentRole === "judge");

  const juryRevealed =
    activeRole === "juror" ||
    activeRole === "judge" ||
    trial.status === "CONCLUDED" ||
    trial.status === "APPEALED" ||
    juryStage?.status === "COMPLETED";

  const latestDefence = [...defenceStages].reverse().find((s) => s.outputContent) || defenceStages[0];
  const latestProsecution =
    [...prosecutionStages].reverse().find((s) => s.outputContent) || prosecutionStages[0];

  // Stenographer spend breakdown per agent role
  const spendByAgent: Record<string, { tokens: number; costUsd: number; calls: number }> = {};
  for (const log of trial.tokenLedger) {
    const bucket = log.agentRole.startsWith("juror") || log.agentRole === "jury_box" ? "Jury Box (12 Jurors)" : log.agentRole.toUpperCase();
    if (!spendByAgent[bucket]) {
      spendByAgent[bucket] = { tokens: 0, costUsd: 0, calls: 0 };
    }
    spendByAgent[bucket].tokens += log.promptTokens + log.completionTokens;
    spendByAgent[bucket].costUsd += log.costUsd;
    spendByAgent[bucket].calls += 1;
  }

  const openStageModal = (stage: TrialStage | undefined, title: string, tag: string, tone: "proceed" | "abandon" | "neutral") => {
    if (!stage) return;
    setModalTab("statement");
    setShowRawPrompt(false);
    setModalData({
      title,
      roleTag: tag,
      statusBadge: stage.status,
      statusTone: tone,
      statement: stage.outputContent || "Stage brief has not yet been filed.",
      trace: stage.reasoningLogs?.[0] || null,
      contextSha256: stage.contextSha256,
    });
  };

  const openJurorModal = (j: JurorVerdict) => {
    setModalTab("statement");
    setShowRawPrompt(false);
    const tone: "proceed" | "abandon" | "neutral" =
      j.verdict === "PROCEED" ? "proceed" : j.verdict === "ABANDON" ? "abandon" : "neutral";
    setModalData({
      title: j.domainName,
      roleTag: "Domain Juror",
      statusBadge: j.verdict ? `${j.verdict} (${j.confidenceScore}%)` : "Listening",
      statusTone: tone,
      statement: j.reasoningMarkdown || `Evaluation Rubric: ${j.rubricFocus}\n\nDeliberation pending.`,
      trace: j.reasoningTrace,
      contextSha256: j.contextSha256,
    });
  };

  const openJudgeModal = () => {
    setModalTab("statement");
    setShowRawPrompt(false);
    const v = trial.judgeRuling?.verdict;
    const tone: "proceed" | "abandon" | "neutral" =
      v === "PROCEED" ? "proceed" : v === "ABANDON" ? "abandon" : "neutral";
    setModalData({
      title: "The Magistrate Synthesis & Decree",
      roleTag: "The Bench",
      statusBadge: v ? v.replace("_", " ") : judgeStage?.status || "Presiding",
      statusTone: tone,
      statement:
        trial.judgeRuling?.decreeMarkdown ||
        judgeStage?.outputContent ||
        "The Bench is awaiting all briefs and 12 sealed juror ballots before rendering its decree.",
      trace: judgeStage?.reasoningLogs?.[0] || null,
      contextSha256: judgeStage?.contextSha256 || null,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. CASE HEADER & ACTIONS */}
      <header className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
              {trial.caseNumber}
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${
                trial.status === "ACTIVE"
                  ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                  : trial.status === "APPEALED"
                  ? "bg-[#FEF3C7] text-[#B45309] border-[#FDE68A]"
                  : "bg-[#F1F5F9] text-[#0F172A] border-[#CBD5E1]"
              }`}
            >
              {trial.status === "ACTIVE" ? "IN SESSION" : trial.status}
            </span>
            {trial.parentTrial && (
              <Link
                href={`/trials/${trial.parentTrial.id}/courtroom`}
                className="text-xs font-semibold text-[#475569] hover:text-[#0F172A] underline"
              >
                Appeal of {trial.parentTrial.caseNumber}
              </Link>
            )}
          </div>
          <h1 className="text-xl font-bold text-[#0F172A]">{trial.matterName}</h1>
          <p className="text-xs text-[#475569]">{trial.coreDilemma}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            onClick={() => setShowEvidenceModal(true)}
            className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition flex items-center gap-1.5"
          >
            <FileText className="w-4 h-4 text-[#B45309]" />
            <span>Dossier ({trial.evidenceFiles.length} Exhibits)</span>
          </button>

          {trial.status === "ACTIVE" && (
            <button
              onClick={() => handleResumeTrial()}
              disabled={resuming}
              className="px-4 py-2 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold transition flex items-center gap-1.5"
            >
              {resuming ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Ensure Worker Running</span>
            </button>
          )}

          {(trial.status === "CONCLUDED" || trial.status === "APPEALED") && (
            <Link
              href={`/trials/${trial.id}/appeal`}
              className="px-4 py-2 rounded-xl bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-bold transition flex items-center gap-1.5 shadow-sm"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#FDE68A]" />
              <span>File Appeal / Retrial</span>
            </Link>
          )}
        </div>
      </header>

      {/* BUDGET GUARDRAIL ALERT */}
      {(budgetPausedMsg || (trial.status === "ACTIVE" && trial.totalCostUsd >= trial.budgetCapUsd)) && (
        <div className="bg-[#FEE2E2] border border-[#FCA5A5] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs text-[#B91C1C] font-semibold">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              {budgetPausedMsg ||
                `Trial paused: Spend ($${trial.totalCostUsd.toFixed(4)}) reached budget ceiling ($${trial.budgetCapUsd.toFixed(2)}).`}
            </span>
          </div>
          <button
            onClick={() => handleResumeTrial(1.0)}
            className="px-4 py-2 rounded-xl bg-[#B91C1C] text-white text-xs font-bold hover:bg-[#991B1B] transition"
          >
            Raise Cap by +$1.00 &amp; Resume
          </button>
        </div>
      )}

      {/* 2. DYNAMIC WORKFLOW PHASE CONTROLLER (Reflects Bailiff's Custom Stages) */}
      <nav className="bg-white border border-[#E2E8F0] rounded-2xl p-2 shadow-sm flex flex-wrap items-center gap-1.5">
        {trial.stages.map((st) => {
          const isSelected = st.stepOrder === selectedStep;
          const isRunning = st.status === "RUNNING";
          const isCompleted = st.status === "COMPLETED";

          return (
            <button
              key={st.id}
              onClick={() => {
                setUserPickedStep(true);
                setSelectedStep(st.stepOrder);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 ${
                isSelected
                  ? "bg-[#0F172A] text-white shadow-sm"
                  : "text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F5F9]"
              }`}
            >
              <span>
                {st.stepOrder}. {st.displayName}
              </span>
              {isRunning && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#FDE68A]" />}
              {isCompleted && !isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />}
            </button>
          );
        })}
      </nav>

      {/* 3. MORPHING COURTROOM STAGE (Clean Light-Mode, Solid Surfaces, Lucide Icons) */}
      <section className="bg-white border border-[#E2E8F0] rounded-3xl p-6 md:p-8 shadow-sm space-y-6">
        {/* A. THE BENCH: THE MAGISTRATE */}
        <div
          className={`transition-all duration-300 text-center ${
            activeRole === "judge" ? "scale-[1.02]" : "opacity-90"
          }`}
        >
          <button
            onClick={openJudgeModal}
            className={`inline-block text-left w-full max-w-xl rounded-2xl p-5 border-2 transition-all hover:shadow-md ${
              activeRole === "judge"
                ? "border-[#B45309] bg-[#FFFBEB]"
                : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#CBD5E1]"
            }`}
          >
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-[#FEF3C7] border border-[#FDE68A] flex items-center justify-center text-[#B45309] shrink-0">
                  <Scale className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] block">
                    The Bench
                  </span>
                  <h2 className="text-base font-bold text-[#0F172A]">The Magistrate</h2>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`text-xs font-bold px-3 py-1 rounded-full border ${
                    trial.judgeRuling?.verdict === "PROCEED"
                      ? "bg-[#DCFCE7] text-[#15803D] border-[#86EFAC]"
                      : trial.judgeRuling?.verdict === "ABANDON"
                      ? "bg-[#FEE2E2] text-[#B91C1C] border-[#FCA5A5]"
                      : "bg-white text-[#475569] border-[#CBD5E1]"
                  }`}
                >
                  {trial.judgeRuling
                    ? `${trial.judgeRuling.verdict.replace("_", " ")} (${trial.judgeRuling.proceedVotes}-${trial.judgeRuling.abandonVotes})`
                    : judgeStage?.status === "RUNNING"
                    ? "Synthesizing..."
                    : "Presiding"}
                </span>
                <ChevronRight className="w-4 h-4 text-[#64748B]" />
              </div>
            </div>

            {trial.judgeRuling && activeRole === "judge" && (
              <div className="mt-4 pt-3 border-t border-[#FDE68A] text-xs text-[#78350F] font-medium line-clamp-2">
                Click to inspect full Magistrate Decree &amp; Binding Covenants.
              </div>
            )}
          </button>
        </div>

        {/* B. OPTIONAL CUSTOM WITNESS PODIUM (Only rendered if Bailiff included Witness stage) */}
        {witnessStages.length > 0 && (
          <div className="max-w-xl mx-auto">
            {witnessStages.map((ws) => (
              <button
                key={ws.id}
                onClick={() => openStageModal(ws, ws.displayName, "Expert Witness", "neutral")}
                className={`w-full text-left rounded-2xl p-4 border-2 transition-all flex items-center justify-between gap-4 ${
                  activeRole === "witness"
                    ? "border-[#0F172A] bg-[#F8FAFC] shadow-md"
                    : "border-[#E2E8F0] bg-white opacity-75 hover:opacity-100"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#F1F5F9] flex items-center justify-center text-[#0F172A]">
                    <Briefcase className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#475569] block">
                      Expert Witness Stand
                    </span>
                    <h3 className="text-sm font-bold text-[#0F172A]">{ws.displayName}</h3>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#475569]">{ws.status}</span>
              </button>
            ))}
          </div>
        )}

        {/* C. THE WELL: DEFENCE VS. PROSECUTION PODIUMS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* DEFENCE */}
          <button
            onClick={() =>
              openStageModal(
                currentViewedStage?.agentRole === "defence" ? currentViewedStage : latestDefence,
                currentViewedStage?.agentRole === "defence"
                  ? currentViewedStage.displayName
                  : latestDefence?.displayName || "Defence Argument",
                "Defence Counsel",
                "proceed"
              )
            }
            className={`text-left rounded-2xl p-5 border-2 transition-all duration-300 flex items-center justify-between gap-4 ${
              activeRole === "defence"
                ? "border-[#15803D] bg-[#F0FDF4] shadow-md scale-[1.01]"
                : activeRole === "juror" || activeRole === "judge"
                ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-55 hover:opacity-90"
                : "border-[#E2E8F0] bg-white opacity-70 hover:opacity-100"
            }`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] flex items-center justify-center text-[#15803D] shrink-0">
                <Shield className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#15803D] block">
                  Defence Counsel
                </span>
                <h3 className="text-sm font-bold text-[#0F172A] truncate">
                  Pro-Thesis Advocacy
                </h3>
                <span className="text-xs font-semibold text-[#475569]">
                  {latestDefence?.status === "COMPLETED"
                    ? "Brief Filed &bull; Position: PROCEED"
                    : latestDefence?.status === "RUNNING"
                    ? "Drafting Brief..."
                    : "Pending"}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#15803D] shrink-0" />
          </button>

          {/* PROSECUTION */}
          <button
            onClick={() =>
              openStageModal(
                latestProsecution,
                latestProsecution?.displayName || "Prosecution Indictment",
                "The Prosecution",
                "abandon"
              )
            }
            className={`text-left rounded-2xl p-5 border-2 transition-all duration-300 flex items-center justify-between gap-4 ${
              activeRole === "prosecution"
                ? "border-[#B91C1C] bg-[#FEF2F2] shadow-md scale-[1.01]"
                : activeRole === "juror" || activeRole === "judge"
                ? "border-[#E2E8F0] bg-[#F8FAFC] opacity-55 hover:opacity-90"
                : "border-[#E2E8F0] bg-white opacity-70 hover:opacity-100"
            }`}
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-[#FEE2E2] border border-[#FCA5A5] flex items-center justify-center text-[#B91C1C] shrink-0">
                <Swords className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#B91C1C] block">
                  The Prosecution
                </span>
                <h3 className="text-sm font-bold text-[#0F172A] truncate">
                  Risk &amp; Deterrence Indictment
                </h3>
                <span className="text-xs font-semibold text-[#475569]">
                  {latestProsecution?.status === "COMPLETED"
                    ? "Indictment Filed &bull; Position: ABANDON"
                    : latestProsecution?.status === "RUNNING"
                    ? "Cross-Examining..."
                    : "Pending"}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-[#B91C1C] shrink-0" />
          </button>
        </div>

        {/* D. THE JURY BOX (Compact when listening; Prominent when deliberating/concluded) */}
        <div
          className={`rounded-2xl border-2 transition-all duration-300 ${
            activeRole === "juror"
              ? "border-[#0F172A] bg-[#F8FAFC] p-5 shadow-md"
              : "border-[#E2E8F0] bg-[#F8FAFC] p-4"
          }`}
        >
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0F172A]" />
              <h3 className="text-sm font-bold text-[#0F172A]">The Jury Box</h3>
            </div>
            <span className="text-xs font-bold text-[#475569]">
              {juryRevealed
                ? `${trial.jurorVerdicts.filter((j) => j.verdict === "PROCEED").length} Proceed / ${
                    trial.jurorVerdicts.filter((j) => j.verdict === "ABANDON").length
                  } Abandon`
                : "Listening to Arguments"}
            </span>
          </div>

          <div
            className={`grid gap-2.5 ${
              juryRevealed
                ? "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
                : "grid-cols-3 sm:grid-cols-4 md:grid-cols-6"
            }`}
          >
            {trial.jurorVerdicts.map((j) => {
              const voted = Boolean(j.verdict);
              const isProceed = j.verdict === "PROCEED";

              return (
                <button
                  key={j.id}
                  onClick={() => openJurorModal(j)}
                  className={`text-left rounded-xl border p-3 transition-all hover:shadow-sm ${
                    juryRevealed && voted
                      ? isProceed
                        ? "border-[#86EFAC] bg-[#F0FDF4]"
                        : "border-[#FCA5A5] bg-[#FEF2F2]"
                      : "border-[#E2E8F0] bg-white hover:border-[#CBD5E1]"
                  }`}
                >
                  <span className="text-xs font-bold text-[#0F172A] block truncate">
                    {j.domainName}
                  </span>
                  <div className="mt-1 flex items-center justify-between text-[11px] font-bold">
                    {juryRevealed && voted ? (
                      <>
                        <span className={isProceed ? "text-[#15803D]" : "text-[#B91C1C]"}>
                          {j.verdict}
                        </span>
                        <span className="text-[#475569]">{j.confidenceScore}%</span>
                      </>
                    ) : (
                      <span className="text-[#64748B] font-medium">
                        {voted ? "Ballot Sealed" : "Listening"}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. APPEALS COMPARATIVE MATRIX (Only shown for an Appeal Trial) */}
      {trial.parentTrial && (
        <section className="bg-white border-2 border-[#B45309] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-3 border-b border-[#E2E8F0]">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#B45309] block">
                Appellate Review Comparison
              </span>
              <h2 className="text-base font-bold text-[#0F172A]">
                Appeal Results vs. Original Trial ({trial.parentTrial.caseNumber})
              </h2>
            </div>

            {trial.judgeRuling && trial.parentTrial.judgeRuling && (
              <div className="flex items-center gap-2 text-xs font-bold">
                <span className="px-3 py-1 rounded-full bg-[#F1F5F9] text-[#475569]">
                  Original: {trial.parentTrial.judgeRuling.verdict} (
                  {trial.parentTrial.judgeRuling.proceedVotes}-
                  {trial.parentTrial.judgeRuling.abandonVotes})
                </span>
                <ArrowRight className="w-4 h-4 text-[#B45309]" />
                <span className="px-3 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                  Appeal: {trial.judgeRuling.verdict.replace("_", " ")} (
                  {trial.judgeRuling.proceedVotes}-{trial.judgeRuling.abandonVotes})
                </span>
              </div>
            )}
          </div>

          {trial.appealReason && (
            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-xs text-[#78350F]">
              <strong>Appeal Grounds &amp; Amended Thesis:</strong> {trial.appealReason}
            </div>
          )}

          {/* Side-by-Side Juror Shift Matrix */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {trial.jurorVerdicts.map((appealJuror) => {
              const origJuror = trial.parentTrial?.jurorVerdicts.find(
                (oj) => oj.jurorIndex === appealJuror.jurorIndex
              );
              const flipped =
                origJuror?.verdict &&
                appealJuror.verdict &&
                origJuror.verdict !== appealJuror.verdict;

              return (
                <div
                  key={appealJuror.id}
                  className={`p-3 rounded-xl border text-xs ${
                    flipped
                      ? "border-[#B45309] bg-[#FFFBEB]"
                      : "border-[#E2E8F0] bg-[#F8FAFC]"
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-[#0F172A] truncate">
                      {appealJuror.domainName}
                    </span>
                    {flipped && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309]">
                        FLIPPED
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-semibold">
                    <span className="text-[#64748B]">
                      {origJuror?.verdict || "N/A"} ({origJuror?.confidenceScore || "—"}%)
                    </span>
                    <ArrowRight className="w-3 h-3 text-[#64748B]" />
                    <span
                      className={
                        appealJuror.verdict === "PROCEED"
                          ? "text-[#15803D]"
                          : appealJuror.verdict === "ABANDON"
                          ? "text-[#B91C1C]"
                          : "text-[#475569]"
                      }
                    >
                      {appealJuror.verdict || "Pending"} ({appealJuror.confidenceScore || "—"}%)
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. THE COURT STENOGRAPHER (Per-Trial Cost, Agent Spend & Execution Logs) */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <button
          onClick={() => setStenoOpen(!stenoOpen)}
          className="w-full px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4 text-left"
        >
          <div className="flex items-center gap-2.5">
            <Activity className="w-4 h-4 text-[#0F172A]" />
            <span className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
              The Court Stenographer &mdash; Per-Trial Spend &amp; Worker Logs
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs font-semibold text-[#475569]">
            <span>
              Total Tokens:{" "}
              <strong className="text-[#0F172A]">{trial.totalTokens.toLocaleString()}</strong>
            </span>
            <span>
              Trial Spend:{" "}
              <strong className="text-[#15803D]">
                ${trial.totalCostUsd.toFixed(4)} / ${trial.budgetCapUsd.toFixed(2)}
              </strong>
            </span>
            {stenoOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {stenoOpen && (
          <div className="p-5 space-y-5">
            {/* Spend Per Agent Breakdown */}
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2.5">
                Cost &amp; Token Breakdown by Agent
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
                {Object.entries(spendByAgent).map(([agent, stat]) => (
                  <div
                    key={agent}
                    className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs"
                  >
                    <span className="text-[10px] font-bold text-[#64748B] block">{agent}</span>
                    <strong className="text-sm font-bold text-[#0F172A] block mt-0.5">
                      ${stat.costUsd.toFixed(4)}
                    </strong>
                    <span className="text-[11px] text-[#475569]">
                      {stat.tokens.toLocaleString()} tokens ({stat.calls} calls)
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live Events & Execution Log */}
            <div>
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2.5">
                Agent Execution &amp; API Log
              </h3>
              <div className="border border-[#E2E8F0] rounded-xl overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#475569]">
                    <tr>
                      <th className="px-3.5 py-2.5">Agent</th>
                      <th className="px-3.5 py-2.5">Model</th>
                      <th className="px-3.5 py-2.5">Started</th>
                      <th className="px-3.5 py-2.5">Completed</th>
                      <th className="px-3.5 py-2.5">Latency</th>
                      <th className="px-3.5 py-2.5">Tokens</th>
                      <th className="px-3.5 py-2.5">Cost</th>
                      <th className="px-3.5 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {trial.tokenLedger.map((entry) => (
                      <tr key={entry.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-3.5 py-2 font-bold text-[#0F172A]">{entry.agentRole}</td>
                        <td className="px-3.5 py-2 text-[#475569]">{entry.modelName}</td>
                        <td className="px-3.5 py-2 text-[#64748B]">
                          {new Date(entry.startedAt).toLocaleTimeString()}
                        </td>
                        <td className="px-3.5 py-2 text-[#64748B]">
                          {new Date(entry.timestamp).toLocaleTimeString()}
                        </td>
                        <td className="px-3.5 py-2 text-[#475569]">{entry.latencyMs}ms</td>
                        <td className="px-3.5 py-2 text-[#0F172A]">
                          {(entry.promptTokens + entry.completionTokens).toLocaleString()}
                        </td>
                        <td className="px-3.5 py-2 font-bold text-[#15803D]">
                          ${entry.costUsd.toFixed(4)}
                        </td>
                        <td className="px-3.5 py-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              entry.status === "SUCCESS"
                                ? "bg-[#DCFCE7] text-[#15803D]"
                                : entry.status === "FALLBACK"
                                ? "bg-[#FEF3C7] text-[#B45309]"
                                : "bg-[#FEE2E2] text-[#B91C1C]"
                            }`}
                          >
                            {entry.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {liveEvents.length > 0 && (
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 space-y-1 max-h-32 overflow-y-auto">
                {liveEvents.map((ev, i) => (
                  <div key={i} className="text-[11px] text-[#475569] flex items-center gap-2">
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="font-bold text-[#0F172A]">{ev.type}:</span>
                    <span>{ev.message}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* SLIDE-IN INSPECTION MODAL (3 TABS: Statement / Cognitive Audit / Air-Gap Audit) */}
      {modalData && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] block">
                  {modalData.roleTag}
                </span>
                <div className="flex items-center gap-2.5 mt-0.5">
                  <h3 className="text-base font-bold text-[#0F172A]">{modalData.title}</h3>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      modalData.statusTone === "proceed"
                        ? "bg-[#DCFCE7] text-[#15803D]"
                        : modalData.statusTone === "abandon"
                        ? "bg-[#FEE2E2] text-[#B91C1C]"
                        : "bg-[#F1F5F9] text-[#475569]"
                    }`}
                  >
                    {modalData.statusBadge}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setModalData(null)}
                className="w-8 h-8 rounded-full border border-[#CBD5E1] bg-white text-[#475569] hover:text-[#0F172A] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Tabs */}
            <div className="px-5 pt-3 border-b border-[#E2E8F0] flex items-center gap-2 bg-white">
              <button
                onClick={() => setModalTab("statement")}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition ${
                  modalTab === "statement"
                    ? "border-[#0F172A] text-[#0F172A]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                Official Statement
              </button>
              <button
                onClick={() => setModalTab("cognitive")}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
                  modalTab === "cognitive"
                    ? "border-[#0F172A] text-[#0F172A]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <Brain className="w-3.5 h-3.5" />
                <span>Cognitive Audit</span>
              </button>
              <button
                onClick={() => setModalTab("airgap")}
                className={`px-3 py-2 text-xs font-bold border-b-2 transition flex items-center gap-1.5 ${
                  modalTab === "airgap"
                    ? "border-[#0F172A] text-[#0F172A]"
                    : "border-transparent text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#15803D]" />
                <span>Air-Gap Verification</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto flex-1 text-xs text-[#334155] leading-relaxed">
              {modalTab === "statement" && (
                <div className="whitespace-pre-wrap">{modalData.statement}</div>
              )}

              {modalTab === "cognitive" && (
                <div className="space-y-4">
                  {modalData.trace ? (
                    <>
                      <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                        <span className="text-[11px] font-bold uppercase text-[#475569] block mb-1">
                          Reasoning Process
                        </span>
                        <p>{modalData.trace.thinkingProcess || "Recorded during execution."}</p>
                      </div>

                      {modalData.trace.decisiveFactors && (
                        <div>
                          <span className="text-[11px] font-bold uppercase text-[#475569] block mb-1.5">
                            Decisive Factors
                          </span>
                          <ul className="list-disc pl-5 space-y-1">
                            {(() => {
                              try {
                                const parsed = JSON.parse(modalData.trace!.decisiveFactors!);
                                return Array.isArray(parsed)
                                  ? parsed.map((f: string, idx: number) => <li key={idx}>{f}</li>)
                                  : <li>{modalData.trace!.decisiveFactors}</li>;
                              } catch {
                                return <li>{modalData.trace!.decisiveFactors}</li>;
                              }
                            })()}
                          </ul>
                        </div>
                      )}

                      {modalData.trace.counterFactual && (
                        <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#78350F]">
                          <strong>Counterfactual (Why opposing stance rejected):</strong>{" "}
                          {modalData.trace.counterFactual}
                        </div>
                      )}

                      {modalData.trace.uncertainties && (
                        <div>
                          <span className="text-[11px] font-bold uppercase text-[#475569] block mb-1">
                            Identified Data Gaps &amp; Confidence Penalties
                          </span>
                          <p>{modalData.trace.uncertainties}</p>
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="text-[#64748B]">
                      Cognitive reasoning trace is recorded once this agent completes execution.
                    </p>
                  )}
                </div>
              )}

              {modalTab === "airgap" && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#F0FDF4] border border-[#86EFAC] flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-[#15803D]">
                        Verified Air-Gap Quarantine
                      </h4>
                      <p className="text-xs text-[#166534] mt-0.5">
                        This agent executed in an isolated context boundary without access to peer juror deliberations.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                      <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                        Model Invoked
                      </span>
                      <strong className="text-xs text-[#0F172A]">
                        {modalData.trace?.modelName || "Configured Role Model"}
                      </strong>
                    </div>
                    <div className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                      <span className="text-[10px] font-bold uppercase text-[#64748B] block">
                        Context SHA-256 Digest
                      </span>
                      <strong className="text-[11px] text-[#0F172A] break-all">
                        {modalData.contextSha256 || "Pending execution"}
                      </strong>
                    </div>
                  </div>

                  {modalData.trace?.rawPromptPayload && (
                    <div>
                      <button
                        onClick={() => setShowRawPrompt(!showRawPrompt)}
                        className="text-xs font-bold text-[#0F172A] hover:underline flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{showRawPrompt ? "Hide Raw Prompt Payload" : "Inspect Exact Prompt Payload"}</span>
                      </button>

                      {showRawPrompt && (
                        <pre className="mt-2 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#334155] whitespace-pre-wrap max-h-60 overflow-y-auto">
                          {modalData.trace.rawPromptPayload}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end">
              <button
                onClick={() => setModalData(null)}
                className="px-4 py-2 rounded-xl bg-[#0F172A] text-white text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EVIDENCE DOSSIER MODAL */}
      {showEvidenceModal && (
        <div className="fixed inset-0 z-50 bg-[#0F172A]/45 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E8F0] rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F172A]">
                Sealed Baseline Evidence Dossier
              </h3>
              <button
                onClick={() => setShowEvidenceModal(false)}
                className="w-8 h-8 rounded-full border border-[#CBD5E1] bg-white flex items-center justify-center text-[#475569]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-[#334155]">
              {trial.evidenceFiles.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold uppercase text-[11px] text-[#475569] block">
                    Attached Exhibits
                  </span>
                  {trial.evidenceFiles.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex justify-between"
                    >
                      <span className="font-bold text-[#0F172A]">{f.fileName}</span>
                      <span className="text-[#64748B]">{(f.byteSize / 1024).toFixed(1)} KB</span>
                    </div>
                  ))}
                </div>
              )}
              <div className="whitespace-pre-wrap leading-relaxed bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0]">
                {trial.baselineDossier || "No baseline dossier text recorded."}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
