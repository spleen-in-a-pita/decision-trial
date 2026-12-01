"use client";

import React, { useEffect, useState } from "react";
import { Key, Cpu, Shield, Save, CheckCircle2 } from "lucide-react";

const MODEL_OPTIONS = [
  { value: "gemini-2.5-pro", label: "Google Gemini 2.5 Pro (Deep Reasoning)" },
  { value: "gemini-3.8-flash", label: "Google Gemini 3.8 Flash (Fast Synthesis)" },
  { value: "gemini-2.5-flash", label: "Google Gemini 2.5 Flash (Low Cost)" },
  { value: "gemini-decision-1", label: "Google Gemini Decision 1 (Calibrated Jury)" },
  { value: "claude-5.5-sonnet", label: "Anthropic Claude 5.5 Sonnet" },
  { value: "claude-5.2-sonnet", label: "Anthropic Claude 5.2 Sonnet" },
  { value: "gpt-4o", label: "OpenAI GPT-4o" },
  { value: "gpt-4o-mini", label: "OpenAI GPT-4o Mini" },
];

export default function SettingsPage() {
  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [claudeApiKey, setClaudeApiKey] = useState("");
  const [openaiApiKey, setOpenaiApiKey] = useState("");

  const [modelBailiff, setModelBailiff] = useState("gemini-2.5-pro");
  const [modelDefence, setModelDefence] = useState("gemini-2.5-pro");
  const [modelProsecution, setModelProsecution] = useState("gemini-2.5-pro");
  const [modelWitness, setModelWitness] = useState("gemini-2.5-flash");
  const [modelJurors, setModelJurors] = useState("gemini-decision-1");
  const [modelJudge, setModelJudge] = useState("gemini-2.5-pro");

  const [defaultBudgetCap, setDefaultBudgetCap] = useState("2.00");
  const [maxParallelJurors, setMaxParallelJurors] = useState("4");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setGeminiApiKey(d.geminiApiKey || "");
        setClaudeApiKey(d.claudeApiKey || "");
        setOpenaiApiKey(d.openaiApiKey || "");
        setModelBailiff(d.modelBailiff || "gemini-2.5-pro");
        setModelDefence(d.modelDefence || "gemini-2.5-pro");
        setModelProsecution(d.modelProsecution || "gemini-2.5-pro");
        setModelWitness(d.modelWitness || "gemini-2.5-flash");
        setModelJurors(d.modelJurors || "gemini-decision-1");
        setModelJudge(d.modelJudge || "gemini-2.5-pro");
        setDefaultBudgetCap(d.defaultBudgetCap || "2.00");
        setMaxParallelJurors(d.maxParallelJurors || "4");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          GEMINI_API_KEY: geminiApiKey,
          ANTHROPIC_API_KEY: claudeApiKey,
          OPENAI_API_KEY: openaiApiKey,
          MODEL_BAILIFF: modelBailiff,
          MODEL_DEFENCE: modelDefence,
          MODEL_PROSECUTION: modelProsecution,
          MODEL_WITNESS: modelWitness,
          MODEL_JURORS: modelJurors,
          MODEL_JUDGE: modelJudge,
          DEFAULT_BUDGET_CAP: defaultBudgetCap,
          MAX_PARALLEL_JURORS: maxParallelJurors,
        }),
      });
      if (res.ok) {
        setSavedBanner(true);
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
        Loading Settings &amp; Model Roster...
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">
          Settings &amp; Courtroom Model Roster
        </h1>
        <p className="text-sm text-[#475569] mt-0.5">
          Configure local provider keys, per-agent model assignments, and execution guardrails.
        </p>
      </div>

      {savedBanner && (
        <div className="p-4 rounded-2xl bg-[#DCFCE7] border border-[#86EFAC] text-xs font-bold text-[#15803D] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>Configuration saved locally to SQLite.</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        {/* API KEYS */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <Key className="w-4 h-4 text-[#B45309]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Provider API Keys (Stored Locally Only)</h2>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Google Gemini API Key
              </label>
              <input
                type="password"
                value={geminiApiKey}
                onChange={(e) => setGeminiApiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Anthropic Claude API Key (Optional)
              </label>
              <input
                type="password"
                value={claudeApiKey}
                onChange={(e) => setClaudeApiKey(e.target.value)}
                placeholder="sk-ant-..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                OpenAI API Key (Optional)
              </label>
              <input
                type="password"
                value={openaiApiKey}
                onChange={(e) => setOpenaiApiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A]"
              />
            </div>
          </div>

          <p className="text-[11px] text-[#64748B]">
            If no external API key is active for a selected provider, the engine runs using its deterministic local simulation mode so you can still test workflows safely at zero cost.
          </p>
        </section>

        {/* ROLE-TO-MODEL ASSIGNMENTS */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <Cpu className="w-4 h-4 text-[#0F172A]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Courtroom Role Model Assignments</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: "The Bailiff (Intake & Flow)", val: modelBailiff, set: setModelBailiff },
              { label: "Defence Counsel", val: modelDefence, set: setModelDefence },
              { label: "The Prosecution", val: modelProsecution, set: setModelProsecution },
              { label: "Expert Witness", val: modelWitness, set: setModelWitness },
              { label: "The 12 Jurors (Parallel)", val: modelJurors, set: setModelJurors },
              { label: "The Magistrate (Judge)", val: modelJudge, set: setModelJudge },
            ].map((item) => (
              <div key={item.label}>
                <label className="block text-xs font-bold text-[#0F172A] mb-1">
                  {item.label}
                </label>
                <select
                  value={item.val}
                  onChange={(e) => item.set(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-semibold text-[#0F172A]"
                >
                  {MODEL_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        </section>

        {/* GUARDRAILS & CONCURRENCY */}
        <section className="bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#E2E8F0]">
            <Shield className="w-4 h-4 text-[#15803D]" />
            <h2 className="text-sm font-bold text-[#0F172A]">Budget &amp; Worker Concurrency Guardrails</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Default Trial Budget Cap (USD)
              </label>
              <input
                type="number"
                step="0.25"
                min="0.10"
                value={defaultBudgetCap}
                onChange={(e) => setDefaultBudgetCap(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold text-[#0F172A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F172A] mb-1">
                Max Parallel Juror Workers (1–12)
              </label>
              <input
                type="number"
                min="1"
                max="12"
                value={maxParallelJurors}
                onChange={(e) => setMaxParallelJurors(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-xs font-bold text-[#0F172A]"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="bg-[#0F172A] hover:bg-[#1E293B] text-white px-6 py-3 rounded-xl text-xs font-bold transition shadow-sm flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? "Saving Settings..." : "Save Configuration"}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
