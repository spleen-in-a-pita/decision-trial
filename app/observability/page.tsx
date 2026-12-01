"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { Activity, Cpu, DollarSign, Clock, Search, CheckCircle2, AlertTriangle, ArrowUpRight } from "lucide-react";

interface ObservabilityData {
  metrics: {
    lifetime: { totalTrials: number; totalTokens: number; totalCostUsd: number };
    thirtyDays: { hasData: boolean; trials: number; tokens: number; costUsd: number };
    costByModel: Record<string, { tokens: number; costUsd: number; calls: number }>;
    costByRole: Record<string, { tokens: number; costUsd: number; calls: number }>;
  };
  workerHealth: {
    active: number;
    queued: number;
    failed: number;
    completed: number;
    maxConcurrency: number;
    status: string;
  };
  modelsAvailable: string[];
  totalLogs: number;
  hasMoreLogs: boolean;
  logs: Array<{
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
    trial: { id: string; caseNumber: string; matterName: string };
  }>;
}

export default function ObservabilityPage() {
  const [data, setData] = useState<ObservabilityData | null>(null);
  const [logs, setLogs] = useState<ObservabilityData["logs"]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  const [searchQ, setSearchQ] = useState("");
  const [modelFilter, setModelFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [offset, setOffset] = useState(0);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);

  const fetchMetrics = useCallback(async (nextOffset = 0, append = false) => {
    try {
      if (append) setLoadingMore(true);
      const params = new URLSearchParams();
      params.set("limit", "20");
      params.set("offset", String(nextOffset));
      if (modelFilter !== "ALL") params.set("model", modelFilter);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (searchQ.trim()) params.set("q", searchQ.trim());

      const res = await fetch(`/api/observability?${params.toString()}`);
      if (!res.ok) return;
      const json: ObservabilityData = await res.json();
      setData(json);
      setLogs((prev) => (append ? [...prev, ...json.logs] : json.logs));
      setOffset(nextOffset + json.logs.length);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [modelFilter, statusFilter, searchQ]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchMetrics(0, false);
    }, 180);
    return () => clearTimeout(t);
  }, [fetchMetrics]);

  // Infinite scroll for API logs
  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !data?.hasMoreLogs) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !loadingMore && data.hasMoreLogs) {
          fetchMetrics(offset, true);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [data?.hasMoreLogs, loadingMore, offset, fetchMetrics]);

  if (loading || !data) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
        Loading System Observability &amp; Ledger...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          System Observability &amp; Financials
        </h1>
        <p className="text-sm text-[#475569] mt-0.5">
          Global LLM token metering, dollar spend attribution, and local worker stability.
        </p>
      </div>

      {/* TOP COST CARDS: PROMINENT 30-DAY + LIFETIME + WORKER HEALTH */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Prominent 30-Day Card (Only shows 30d numbers if data exists) */}
        <div className="lg:col-span-5 bg-white border-2 border-[#0F172A] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B45309] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full border border-[#FDE68A]">
              Last 30 Days Spend
            </span>
            <Clock className="w-4 h-4 text-[#475569]" />
          </div>
          {data.metrics.thirtyDays.hasData ? (
            <div className="grid grid-cols-3 gap-4">
              <div>
                <span className="text-xs text-[#475569] block">Trials</span>
                <strong className="text-2xl font-extrabold text-[#0F172A]">
                  {data.metrics.thirtyDays.trials}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#475569] block">Tokens</span>
                <strong className="text-2xl font-extrabold text-[#0F172A]">
                  {data.metrics.thirtyDays.tokens.toLocaleString()}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#475569] block">30d Spend</span>
                <strong className="text-2xl font-extrabold text-[#15803D]">
                  ${data.metrics.thirtyDays.costUsd.toFixed(4)}
                </strong>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[#64748B]">
              No trials executed within the past 30 days.
            </p>
          )}
        </div>

        {/* Lifetime Metrics */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Lifetime Totals
            </span>
            <DollarSign className="w-4 h-4 text-[#64748B]" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <span className="text-xs text-[#64748B] block">Trials</span>
              <strong className="text-xl font-bold text-[#0F172A]">
                {data.metrics.lifetime.totalTrials}
              </strong>
            </div>
            <div>
              <span className="text-xs text-[#64748B] block">Tokens</span>
              <strong className="text-xl font-bold text-[#0F172A]">
                {data.metrics.lifetime.totalTokens.toLocaleString()}
              </strong>
            </div>
            <div>
              <span className="text-xs text-[#64748B] block">Total Cost</span>
              <strong className="text-xl font-bold text-[#0F172A]">
                ${data.metrics.lifetime.totalCostUsd.toFixed(4)}
              </strong>
            </div>
          </div>
        </div>

        {/* Worker Pool Health */}
        <div className="lg:col-span-3 bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#475569]">
              Worker Pool
            </span>
            {data.workerHealth.status === "HEALTHY" ? (
              <CheckCircle2 className="w-4 h-4 text-[#15803D]" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[#64748B] block">Active / Max</span>
              <strong className="text-base font-bold text-[#0F172A]">
                {data.workerHealth.active} / {data.workerHealth.maxConcurrency}
              </strong>
            </div>
            <div>
              <span className="text-[#64748B] block">Failed Jobs</span>
              <strong
                className={`text-base font-bold ${
                  data.workerHealth.failed > 0 ? "text-[#B91C1C]" : "text-[#15803D]"
                }`}
              >
                {data.workerHealth.failed}
              </strong>
            </div>
          </div>
        </div>
      </section>

      {/* COST BREAKDOWN BY MODEL & AGENT ROLE */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#B45309]" />
            <span>Spend by Model Family</span>
          </h2>
          <div className="space-y-2">
            {Object.entries(data.metrics.costByModel).map(([model, stats]) => (
              <div
                key={model}
                className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-xs"
              >
                <div>
                  <strong className="text-[#0F172A] block">{model}</strong>
                  <span className="text-[#64748B]">
                    {stats.calls} API calls &bull; {stats.tokens.toLocaleString()} tokens
                  </span>
                </div>
                <strong className="text-sm font-bold text-[#15803D]">
                  ${stats.costUsd.toFixed(4)}
                </strong>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E8F0] rounded-2xl p-5 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
            <Activity className="w-4 h-4 text-[#15803D]" />
            <span>Spend by Courtroom Role</span>
          </h2>
          <div className="space-y-2">
            {Object.entries(data.metrics.costByRole).map(([role, stats]) => (
              <div
                key={role}
                className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-xs"
              >
                <div>
                  <strong className="text-[#0F172A] uppercase block">{role}</strong>
                  <span className="text-[#64748B]">
                    {stats.calls} runs &bull; {stats.tokens.toLocaleString()} tokens
                  </span>
                </div>
                <strong className="text-sm font-bold text-[#0F172A]">
                  ${stats.costUsd.toFixed(4)}
                </strong>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FILTERABLE API & WORKER CALL LOGS WITH INFINITE SCROLL */}
      <section className="bg-white border border-[#E2E8F0] rounded-2xl shadow-sm overflow-hidden">
        <div className="p-5 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              System-Wide API &amp; Worker Event Log ({data.totalLogs})
            </h2>
            <p className="text-xs text-[#64748B]">
              Filter by case, agent role, model, or execution status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                placeholder="Filter case # or role..."
                className="pl-8 pr-3 py-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A]"
              />
            </div>

            <select
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A]"
            >
              <option value="ALL">All Models</option>
              {data.modelsAvailable.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A]"
            >
              <option value="ALL">All Statuses</option>
              <option value="SUCCESS">Success</option>
              <option value="FALLBACK">Local Fallback</option>
              <option value="ERROR">Error</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[11px] font-bold text-[#475569]">
              <tr>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Agent Role</th>
                <th className="px-4 py-3">Model</th>
                <th className="px-4 py-3">Tokens</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Cost</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {logs.map((log) => (
                <tr key={log.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 font-bold text-[#0F172A]">
                    <Link
                      href={`/trials/${log.trial.id}/courtroom`}
                      className="hover:underline flex items-center gap-1"
                    >
                      <span>{log.trial.caseNumber}</span>
                      <ArrowUpRight className="w-3 h-3 text-[#64748B]" />
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#0F172A]">{log.agentRole}</td>
                  <td className="px-4 py-3 text-[#475569]">{log.modelName}</td>
                  <td className="px-4 py-3 text-[#0F172A]">
                    {(log.promptTokens + log.completionTokens).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-[#475569]">{log.latencyMs}ms</td>
                  <td className="px-4 py-3 font-bold text-[#15803D]">
                    ${log.costUsd.toFixed(4)}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        log.status === "SUCCESS"
                          ? "bg-[#DCFCE7] text-[#15803D]"
                          : log.status === "FALLBACK"
                          ? "bg-[#FEF3C7] text-[#B45309]"
                          : "bg-[#FEE2E2] text-[#B91C1C]"
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#64748B]">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {data.hasMoreLogs && (
          <div ref={loadMoreRef} className="p-4 text-center border-t border-[#E2E8F0]">
            <button
              onClick={() => fetchMetrics(offset, true)}
              disabled={loadingMore}
              className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-bold text-[#475569] hover:text-[#0F172A]"
            >
              {loadingMore ? "Loading older events..." : "Load More Events"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
