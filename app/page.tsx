"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import {
  Search,
  Scale,
  Clock,
  DollarSign,
  Gavel,
  ArrowUpRight,
  Trash2,
  Play,
  FileEdit,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ChevronRight,
  Layers,
  Filter,
} from "lucide-react";

interface TrialSummary {
  id: string;
  caseNumber: string;
  matterName: string;
  coreDilemma: string;
  status: string;
  currentStep: number;
  version: number;
  parentTrialId: string | null;
  isLatestRuling: boolean;
  totalTokens: number;
  totalCostUsd: number;
  budgetCapUsd: number;
  createdAt: string;
  updatedAt: string;
  evidenceFiles: Array<{ id: string; fileName: string }>;
  intakeMessages: Array<{ id: string; sender: string }>;
  judgeRuling: { verdict: string; proceedVotes: number; abandonVotes: number } | null;
  jurorVerdicts: Array<{ id: string; verdict: string | null; confidenceScore: number | null }>;
  stages: Array<{ id: string; stepOrder: number; displayName: string; status: string; agentRole: string }>;
}

interface DocketMetrics {
  lifetime: { totalTrials: number; totalTokens: number; totalCostUsd: number };
  thirtyDays: { trials: number; tokens: number; costUsd: number };
  appeals: { appealedRatePct: number; overturnRatePct: number; totalAppeals: number; overturnedCount: number };
}

export default function GrandDocketPage() {
  const [metrics, setMetrics] = useState<DocketMetrics | null>(null);
  const [trials, setTrials] = useState<TrialSummary[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters (only affect cards, not Top Metrics Ribbon)
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [latestOnly, setLatestOnly] = useState(false);

  // Progressive infinite scroll for Completed trials
  const [completedVisibleCount, setCompletedVisibleCount] = useState(6);
  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const fetchDocket = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("q", searchQuery.trim());
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (latestOnly) params.set("latestOnly", "true");

      const res = await fetch(`/api/trials?${params.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setMetrics(data.metrics);
      setTrials(data.trials || []);
    } catch (err) {
      console.error("Failed to fetch docket:", err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, statusFilter, latestOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchDocket();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchDocket]);

  // Reset completed slice when filters change
  useEffect(() => {
    setCompletedVisibleCount(6);
  }, [searchQuery, statusFilter, latestOnly]);

  const activeTrials = trials.filter((t) => t.status === "ACTIVE");
  const draftTrials = trials.filter((t) =>
    ["DRAFT", "INTAKE", "FLOW_DESIGN"].includes(t.status)
  );
  const completedTrials = trials.filter((t) =>
    ["CONCLUDED", "APPEALED"].includes(t.status)
  );

  // Infinite scroll observer for completed trials
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && completedVisibleCount < completedTrials.length) {
          setCompletedVisibleCount((prev) => prev + 6);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [completedVisibleCount, completedTrials.length]);

  const handleScrapDraft = async (trial: TrialSummary) => {
    const confirmed = window.confirm(
      `Scrap draft ${trial.caseNumber} ("${trial.matterName}")? This permanently deletes the draft and cannot be undone.`
    );
    if (!confirmed) return;
    const res = await fetch(`/api/trials/${trial.id}`, { method: "DELETE" });
    if (res.ok) {
      fetchDocket();
    }
  };

  const getDraftMissingChecklist = (t: TrialSummary) => {
    const missing: string[] = [];
    if (t.evidenceFiles.length === 0) missing.push("No exhibits attached");
    const userMsgs = t.intakeMessages.filter((m) => m.sender === "user").length;
    if (userMsgs === 0) missing.push("Awaiting discovery input");
    if (t.status === "INTAKE" || t.status === "DRAFT") {
      missing.push("Flow Design not finalized");
    } else if (t.status === "FLOW_DESIGN") {
      missing.push("Ready to seal docket & call court to order");
    }
    return missing;
  };

  const renderVerdictBadge = (verdict?: string, status?: string) => {
    if (status === "APPEALED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
          <RotateCcw className="w-3 h-3" />
          APPEALED ({verdict || "REVIEWED"})
        </span>
      );
    }
    if (verdict === "PROCEED") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
          <CheckCircle2 className="w-3 h-3" />
          PROCEED
        </span>
      );
    }
    if (verdict === "ABANDON") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEE2E2] text-[#B91C1C] border border-[#FCA5A5]">
          <AlertCircle className="w-3 h-3" />
          ABANDON
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
        <Scale className="w-3 h-3" />
        CONDITIONAL PROCEED
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* PAGE TITLE */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            The Grand Docket
          </h1>
          <p className="text-sm text-[#475569] mt-0.5">
            Supervise live courtroom proceedings, resume pending intakes, and audit past rulings.
          </p>
        </div>
      </div>

      {/* 1. TOP METRICS RIBBON (Global DB state — unaffected by filter bar) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* PROMINENT LAST 30 DAYS CARD */}
        <div className="lg:col-span-5 bg-white border-2 border-[#0F172A] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B45309] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full border border-[#FDE68A]">
              Last 30 Days
            </span>
            <Clock className="w-4 h-4 text-[#475569]" />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <span className="text-xs text-[#475569] font-medium block">Trials Run</span>
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {metrics ? metrics.thirtyDays.trials : "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#475569] font-medium block">Tokens Used</span>
              <span className="text-2xl font-extrabold text-[#0F172A] tabular-nums">
                {metrics ? metrics.thirtyDays.tokens.toLocaleString() : "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#475569] font-medium block">30d Spend</span>
              <span className="text-2xl font-extrabold text-[#15803D] tabular-nums">
                {metrics ? `$${metrics.thirtyDays.costUsd.toFixed(3)}` : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* LIFETIME METRICS CARD */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Lifetime Totals
            </span>
            <DollarSign className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <span className="text-xs text-[#64748B] block">Total Trials</span>
              <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                {metrics ? metrics.lifetime.totalTrials : "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#64748B] block">Tokens</span>
              <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                {metrics ? metrics.lifetime.totalTokens.toLocaleString() : "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#64748B] block">Total Spend</span>
              <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                {metrics ? `$${metrics.lifetime.totalCostUsd.toFixed(3)}` : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* APPEALS & OVERTURN RATE CARD */}
        <div className="lg:col-span-3 bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Appeals Dynamics
            </span>
            <Gavel className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs text-[#64748B] block">Appealed</span>
              <span className="text-xl font-bold text-[#0F172A] tabular-nums">
                {metrics ? `${metrics.appeals.appealedRatePct}%` : "—"}
              </span>
            </div>
            <div>
              <span className="text-xs text-[#64748B] block">Overturned</span>
              <span className="text-xl font-bold text-[#B45309] tabular-nums">
                {metrics ? `${metrics.appeals.overturnRatePct}%` : "—"}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FILTER BAR (Only filters trial cards below) */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        {/* Free-text search on Case # & Matter */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Case # (e.g. CASE-2026-001) or Matter..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] placeholder:text-[#64748B] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
          />
        </div>

        {/* Status Dropdown */}
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-[#64748B]" />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active Trials</option>
            <option value="DRAFT_INTAKE">Drafts &amp; Intake</option>
            <option value="CONCLUDED">Concluded</option>
            <option value="APPEALED">Appealed</option>
          </select>
        </div>

        {/* Toggle: All Trials vs Latest Ruling Only */}
        <div className="flex items-center bg-[#F1F5F9] p-1 rounded-xl border border-[#E2E8F0]">
          <button
            onClick={() => setLatestOnly(false)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              !latestOnly
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            All Trials
          </button>
          <button
            onClick={() => setLatestOnly(true)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
              latestOnly
                ? "bg-white text-[#0F172A] shadow-sm"
                : "text-[#475569] hover:text-[#0F172A]"
            }`}
          >
            Latest Ruling Only
          </button>
        </div>
      </section>

      {loading ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
          Loading Grand Docket records...
        </div>
      ) : trials.length === 0 ? (
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
          <Scale className="w-10 h-10 text-[#64748B] mx-auto" />
          <h3 className="text-base font-bold text-[#0F172A]">No matching trials found</h3>
          <p className="text-xs text-[#475569]">
            Adjust your filters or start a new decision trial to bring a matter before the court.
          </p>
        </div>
      ) : (
        <div className="space-y-10">
          {/* SECTION 1: ACTIVE TRIALS (Prominent, Detailed Cards) */}
          {activeTrials.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#15803D] animate-pulse" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
                  Active Courtroom Proceedings ({activeTrials.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {activeTrials.map((trial) => {
                  const activeStage = trial.stages.find((s) => s.stepOrder === trial.currentStep);
                  const votedJurors = trial.jurorVerdicts.filter((j) => j.verdict !== null);
                  const avgConfidence =
                    votedJurors.length > 0
                      ? Math.round(
                          votedJurors.reduce((acc, j) => acc + (j.confidenceScore || 0), 0) /
                            votedJurors.length
                        )
                      : null;

                  return (
                    <div
                      key={trial.id}
                      className="bg-white border-2 border-[#0F172A] rounded-2xl p-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                    >
                      <div className="space-y-3 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]">
                            {trial.caseNumber}
                          </span>
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] border border-[#86EFAC]">
                            IN SESSION &bull; Step {trial.currentStep} of {trial.stages.length || 5}
                          </span>
                          {trial.parentTrialId && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569]">
                              Appeal v{trial.version}
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-[#0F172A]">{trial.matterName}</h3>
                          <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                            {trial.coreDilemma}
                          </p>
                        </div>

                        {/* Progress Metrics */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 border-t border-[#E2E8F0] text-xs">
                          <div>
                            <span className="text-[#64748B] block text-[11px]">Active Stage</span>
                            <strong className="text-[#0F172A]">
                              {activeStage ? activeStage.displayName : `Stage ${trial.currentStep}`}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#64748B] block text-[11px]">Jury Progress</span>
                            <strong className="text-[#0F172A]">
                              {votedJurors.length} / {trial.jurorVerdicts.length || 12} Voted
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#64748B] block text-[11px]">Avg Confidence</span>
                            <strong className="text-[#0F172A]">
                              {avgConfidence !== null ? `${avgConfidence}%` : "Awaiting Jury"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-[#64748B] block text-[11px]">Spend / Cap</span>
                            <strong className="text-[#15803D]">
                              ${trial.totalCostUsd.toFixed(3)} / ${trial.budgetCapUsd.toFixed(2)}
                            </strong>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <Link
                          href={`/trials/${trial.id}/courtroom`}
                          className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-5 py-3 rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2"
                        >
                          <Play className="w-4 h-4" />
                          <span>Enter Courtroom</span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 2: DRAFTS, INTAKE & FLOW DESIGN */}
          {draftTrials.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#B45309]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
                  Pending Intakes &amp; Flow Design ({draftTrials.length})
                </h2>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draftTrials.map((trial) => {
                  const missing = getDraftMissingChecklist(trial);
                  const targetHref =
                    trial.status === "FLOW_DESIGN"
                      ? `/trials/${trial.id}/design`
                      : `/trials/${trial.id}/intake`;

                  return (
                    <div
                      key={trial.id}
                      className="bg-white border border-[#CBD5E1] rounded-2xl p-5 shadow-sm flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#475569]">
                            {trial.caseNumber}
                          </span>
                          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                            {trial.status === "FLOW_DESIGN" ? "Flow Design" : "Intake Draft"}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-[#0F172A]">
                          {trial.matterName}
                        </h3>

                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 space-y-1">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[#475569] block">
                            Remaining Before Trial:
                          </span>
                          <ul className="text-xs text-[#475569] space-y-1">
                            {missing.map((m, idx) => (
                              <li key={idx} className="flex items-center gap-1.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#B45309]" />
                                <span>{m}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-[#E2E8F0]">
                        <button
                          onClick={() => handleScrapDraft(trial)}
                          className="text-xs font-semibold text-[#B91C1C] hover:bg-[#FEE2E2] px-3 py-2 rounded-xl transition flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Scrap Draft</span>
                        </button>

                        <Link
                          href={targetHref}
                          className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          <span>
                            {trial.status === "FLOW_DESIGN" ? "Open Flow Design" : "Resume Intake"}
                          </span>
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* SECTION 3: COMPLETED & APPEALED TRIALS (Compact + Infinite Scroll) */}
          {completedTrials.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
                  <h2 className="text-sm font-bold uppercase tracking-wider text-[#0F172A]">
                    Concluded Docket History ({completedTrials.length})
                  </h2>
                </div>
                <span className="text-xs text-[#64748B]">
                  Showing {Math.min(completedVisibleCount, completedTrials.length)} of{" "}
                  {completedTrials.length}
                </span>
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-2xl divide-y divide-[#E2E8F0] shadow-sm overflow-hidden">
                {completedTrials.slice(0, completedVisibleCount).map((trial) => (
                  <div
                    key={trial.id}
                    className="p-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 hover:bg-[#F8FAFC] transition"
                  >
                    <div className="flex items-center gap-4 min-w-0 flex-1">
                      <span className="text-xs font-bold text-[#475569] shrink-0 w-28">
                        {trial.caseNumber}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-[#0F172A] truncate">
                            {trial.matterName}
                          </h3>
                          {trial.parentTrialId && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#F1F5F9] text-[#475569] shrink-0">
                              Retrial v{trial.version}
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-[#64748B]">
                          {new Date(trial.updatedAt).toLocaleDateString()} &bull;{" "}
                          {trial.judgeRuling
                            ? `${trial.judgeRuling.proceedVotes}-${trial.judgeRuling.abandonVotes} Jury Split`
                            : "Ruling Sealed"}{" "}
                          &bull; ${trial.totalCostUsd.toFixed(3)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {renderVerdictBadge(trial.judgeRuling?.verdict, trial.status)}

                      <Link
                        href={`/trials/${trial.id}/courtroom`}
                        className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-bold text-[#0F172A] transition flex items-center gap-1"
                      >
                        <span>Review Docket</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {completedVisibleCount < completedTrials.length && (
                <div ref={loadMoreRef} className="text-center py-3">
                  <button
                    onClick={() => setCompletedVisibleCount((prev) => prev + 6)}
                    className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-bold text-[#475569] hover:text-[#0F172A] transition inline-flex items-center gap-1.5"
                  >
                    <span>Load More Concluded Cases</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
