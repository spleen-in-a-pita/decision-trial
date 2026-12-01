"use client";

import React, { useEffect, useState, useRef, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  FileText,
  Upload,
  FolderPlus,
  Trash2,
  Send,
  ArrowRight,
  Save,
  BookOpen,
  MessageSquare,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

interface EvidenceFile {
  id: string;
  fileName: string;
  filePath: string;
  fileType: string;
  byteSize: number;
  summary: string | null;
}

interface IntakeMessage {
  id: string;
  sender: string;
  content: string;
  timestamp: string;
}

interface TrialDetail {
  id: string;
  caseNumber: string;
  matterName: string;
  coreDilemma: string;
  status: string;
  budgetCapUsd: number;
  totalTokens: number;
  totalCostUsd: number;
  baselineDossier: string | null;
  evidenceFiles: EvidenceFile[];
  intakeMessages: IntakeMessage[];
}

export default function IntakeChamberPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [trial, setTrial] = useState<TrialDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatInput, setChatInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  // Evidence state
  const [localPathInput, setLocalPathInput] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [evidenceError, setEvidenceError] = useState("");
  const [dragActive, setDragActive] = useState(false);

  // Matter metadata editing (autosaved)
  const [matterName, setMatterName] = useState("");
  const [coreDilemma, setCoreDilemma] = useState("");
  const [saveIndicator, setSaveIndicator] = useState<"saved" | "saving">("saved");

  // Transition state
  const [sealingFlow, setSealingFlow] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const loadTrial = useCallback(async () => {
    try {
      const res = await fetch(`/api/trials/${id}`);
      if (!res.ok) return;
      const data: TrialDetail = await res.json();
      setTrial(data);
      setMatterName(data.matterName);
      setCoreDilemma(data.coreDilemma);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTrial();
  }, [loadTrial]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [trial?.intakeMessages.length]);

  const handleSaveMetadata = async () => {
    if (!trial) return;
    setSaveIndicator("saving");
    try {
      await fetch(`/api/trials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matterName, coreDilemma }),
      });
      await loadTrial();
    } finally {
      setSaveIndicator("saved");
    }
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || sendingChat) return;

    const messageText = chatInput.trim();
    setChatInput("");
    setSendingChat(true);

    try {
      const res = await fetch(`/api/trials/${id}/intake/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: messageText }),
      });
      if (res.ok) {
        await loadTrial();
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleUploadFile = async (file: File) => {
    setUploadingFile(true);
    setEvidenceError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch(`/api/trials/${id}/evidence`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setEvidenceError(data.error || "Upload failed");
      } else {
        await loadTrial();
      }
    } catch (err: any) {
      setEvidenceError(err.message);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleAddLocalPath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localPathInput.trim()) return;
    setUploadingFile(true);
    setEvidenceError("");
    try {
      const res = await fetch(`/api/trials/${id}/evidence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ localPath: localPathInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEvidenceError(data.error || "Failed to reference local path");
      } else {
        setLocalPathInput("");
        await loadTrial();
      }
    } catch (err: any) {
      setEvidenceError(err.message);
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDeleteEvidence = async (evidenceId: string) => {
    await fetch(`/api/trials/${id}/evidence?evidenceId=${evidenceId}`, {
      method: "DELETE",
    });
    await loadTrial();
  };

  const handleProceedToFlowDesign = async () => {
    setSealingFlow(true);
    try {
      await fetch(`/api/trials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ matterName, coreDilemma }),
      });
      const res = await fetch(`/api/trials/${id}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "SEAL_INTAKE_AND_INIT_FLOW", forceRedesign: true }),
      });
      if (res.ok) {
        router.push(`/trials/${id}/design`);
      } else {
        setSealingFlow(false);
      }
    } catch {
      setSealingFlow(false);
    }
  };

  const handleScrapDraft = async () => {
    const ok = window.confirm(
      `Scrap draft ${trial?.caseNumber}? All discovery messages and attached exhibits for this draft will be deleted.`
    );
    if (!ok) return;
    await fetch(`/api/trials/${id}`, { method: "DELETE" });
    router.push("/");
  };

  if (loading) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center text-sm text-[#475569]">
        Opening Bailiff Intake Chamber...
      </div>
    );
  }

  if (!trial) {
    return (
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-12 text-center space-y-3">
        <p className="text-sm font-bold text-[#0F172A]">Trial draft not found.</p>
        <Link href="/" className="text-xs font-bold text-[#B45309] hover:underline">
          Return to Grand Docket
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* TOP WORKSPACE HEADER */}
      <div className="bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A] shrink-0">
            {trial.caseNumber}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold text-[#0F172A] truncate">
                Bailiff Intake Chamber
              </h1>
              <span className="text-[11px] font-medium text-[#15803D] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                {saveIndicator === "saving" ? "Saving..." : "Autosaved"}
              </span>
            </div>
            <p className="text-xs text-[#475569] truncate">{trial.matterName}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            onClick={handleProceedToFlowDesign}
            disabled={sealingFlow}
            className="bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-60 text-white px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm"
          >
            {sealingFlow ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Bailiff Impaneling Court...</span>
              </>
            ) : (
              <>
                <span>Skip Further Inquiry &amp; Design Flow</span>
                <ArrowRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* PROGRESS BANNER WHEN TRANSITIONING TO FLOW DESIGN */}
      {sealingFlow && (
        <div className="bg-[#FEF3C7] border border-[#FDE68A] rounded-2xl p-4 flex items-center gap-3 text-xs font-semibold text-[#78350F]">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>
            Sealing baseline evidentiary dossier and generating tailored dynamic stages + 12 domain jurors...
          </span>
        </div>
      )}

      {/* NOTEBOOKLM-STYLE 3-PANEL WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[640px]">
        {/* PANEL 1 (LEFT): EVIDENCE & SOURCES */}
        <section className="lg:col-span-3 bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-[#B45309]" />
                <span>Sources &amp; Exhibits</span>
              </h2>
              <span className="text-[11px] font-bold text-[#64748B]">
                {trial.evidenceFiles.length}
              </span>
            </div>

            {/* Drag and Drop Upload */}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleUploadFile(file);
              }}
              className={`block border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition ${
                dragActive
                  ? "border-[#0F172A] bg-[#F1F5F9]"
                  : "border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#94A3B8]"
              }`}
            >
              <Upload className="w-5 h-5 text-[#475569] mx-auto mb-1.5" />
              <span className="text-xs font-bold text-[#0F172A] block">
                {uploadingFile ? "Processing..." : "Drop file or click to upload"}
              </span>
              <span className="text-[11px] text-[#64748B]">
                Markdown, TXT, JSON, PDF, CSV
              </span>
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadFile(f);
                }}
              />
            </label>

            {/* Local File Path Picker */}
            <form onSubmit={handleAddLocalPath} className="space-y-2">
              <label className="block text-[11px] font-bold text-[#475569]">
                Or attach local Windows file path:
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={localPathInput}
                  onChange={(e) => setLocalPathInput(e.target.value)}
                  placeholder="C:\Users\...\notes.md"
                  className="flex-1 min-w-0 px-2.5 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A]"
                />
                <button
                  type="submit"
                  disabled={uploadingFile}
                  title="Attach local path"
                  className="px-2.5 py-2 rounded-lg bg-[#0F172A] text-white text-xs font-bold hover:bg-[#1E293B] transition shrink-0"
                >
                  <FolderPlus className="w-4 h-4" />
                </button>
              </div>
            </form>

            {evidenceError && (
              <div className="p-2.5 rounded-xl bg-[#FEE2E2] text-[11px] font-semibold text-[#B91C1C] flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{evidenceError}</span>
              </div>
            )}

            {/* Attached Exhibits List */}
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {trial.evidenceFiles.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-4">
                  No exhibits attached yet.
                </p>
              ) : (
                trial.evidenceFiles.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-[#0F172A] block truncate">
                        {ev.fileName}
                      </span>
                      <span className="text-[10px] text-[#64748B] block">
                        {ev.fileType.toUpperCase()} &bull; {(ev.byteSize / 1024).toFixed(1)} KB
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteEvidence(ev.id)}
                      className="text-[#64748B] hover:text-[#B91C1C] p-1 transition shrink-0"
                      title="Remove exhibit"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] text-[11px] text-[#64748B]">
            Stored locally in git-ignored evidence locker.
          </div>
        </section>

        {/* PANEL 2 (CENTER): BAILIFF DISCOVERY CHAT */}
        <section className="lg:col-span-5 bg-white border border-[#E2E8F0] rounded-2xl shadow-sm flex flex-col overflow-hidden max-h-[680px]">
          <div className="px-5 py-3.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-[#0F172A]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A]">
                Bailiff Discovery Interview
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-[#64748B]">
              {trial.intakeMessages.length} turns &bull; ${trial.totalCostUsd.toFixed(4)}
            </span>
          </div>

          {/* Chat Thread */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {trial.intakeMessages.map((msg) => {
              const isUser = msg.sender === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#64748B] mb-1 px-1">
                    {isUser ? "You (Matter Owner)" : "The Bailiff"}
                  </span>
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "bg-[#0F172A] text-white"
                        : "bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]"
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            })}

            {sendingChat && (
              <div className="flex items-center gap-2 text-xs text-[#64748B] px-1">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Bailiff is reviewing dossier and preparing next question...</span>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Chat Input */}
          <form
            onSubmit={handleSendChat}
            className="p-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-end gap-2"
          >
            <textarea
              rows={2}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSendChat(e);
                }
              }}
              placeholder="Answer the Bailiff or add constraints, timelines, and context..."
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0F172A] resize-none"
            />
            <button
              type="submit"
              disabled={sendingChat || !chatInput.trim()}
              className="bg-[#0F172A] hover:bg-[#1E293B] disabled:opacity-50 text-white p-3 rounded-xl transition shrink-0"
              title="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </section>

        {/* PANEL 3 (RIGHT): LIVE BASELINE DOSSIER & MATTER SETTINGS */}
        <section className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-2xl p-4 shadow-sm flex flex-col gap-4 max-h-[680px]">
          <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#0F172A] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#15803D]" />
              <span>Live Baseline Dossier</span>
            </h2>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-[#DCFCE7] text-[#15803D]">
              Auto-Synced
            </span>
          </div>

          {/* Editable Matter Metadata */}
          <div className="space-y-2.5 bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0]">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#475569] block mb-1">
                Matter Title
              </label>
              <input
                type="text"
                value={matterName}
                onChange={(e) => setMatterName(e.target.value)}
                onBlur={handleSaveMetadata}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold text-[#0F172A]"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#475569] block mb-1">
                Core Dilemma
              </label>
              <textarea
                rows={2}
                value={coreDilemma}
                onChange={(e) => setCoreDilemma(e.target.value)}
                onBlur={handleSaveMetadata}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white text-xs text-[#0F172A]"
              />
            </div>
          </div>

          {/* Live Dossier Markdown Preview */}
          <div className="flex-1 overflow-y-auto bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 text-xs text-[#334155] whitespace-pre-wrap leading-relaxed">
            {trial.baselineDossier || "Dossier will populate as you add exhibits and answer discovery prompts."}
          </div>
        </section>
      </div>
    </div>
  );
}
