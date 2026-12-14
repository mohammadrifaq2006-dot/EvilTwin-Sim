"use client";

import React from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Download,
  FileCode2,
  FileText,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AuditScorecard,
  DEFENSE_METADATA,
  DefenseKey,
  renderMarkdownAuditReport,
  SimulationState,
} from "@/lib/rf-sim-engine";

interface AuditScorecardModalProps {
  open: boolean;
  onClose: () => void;
  scorecard: AuditScorecard;
  state: SimulationState;
}

export async function downloadAuditReport(
  state: SimulationState,
  scorecard: AuditScorecard,
  format: "json" | "md"
): Promise<void> {
  const filename = `eviltwin-audit-${scorecard.scenario.id}-${scorecard.sessionId.toLowerCase()}.${format}`;

  let content = "";
  const mime = format === "md" ? "text/markdown;charset=utf-8" : "application/json;charset=utf-8";

  const reportScorecard: AuditScorecard = {
    ...scorecard,
    generatedAt: new Date().toISOString(),
  };

  try {
    const res = await fetch("/api/sim/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ format, state }),
    });
    if (res.ok) {
      content = await res.text();
    } else {
      throw new Error("Fallback to deterministic client generator");
    }
  } catch {
    content =
      format === "md"
        ? renderMarkdownAuditReport(reportScorecard)
        : JSON.stringify(reportScorecard, null, 2);
  }

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AuditScorecardModal({
  open,
  onClose,
  scorecard,
  state,
}: AuditScorecardModalProps) {
  if (!open) return null;

  const riskBadgeColor =
    scorecard.overallRisk === "CRITICAL"
      ? "border-[#ff2a55] bg-[#ff2a55]/15 text-[#ff2a55]"
      : scorecard.overallRisk === "HARDENED"
        ? "border-[#00ff66] bg-[#00ff66]/15 text-[#00ff66]"
        : scorecard.overallRisk === "LOW"
          ? "border-[#00e5ff] bg-[#00e5ff]/15 text-[#00e5ff]"
          : "border-[#f59e0b] bg-[#f59e0b]/15 text-[#f59e0b]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Forensic Post-Mortem Wireless Audit Scorecard"
    >
      <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-500/30 bg-[#060d12] shadow-[0_0_50px_rgba(0,229,255,0.16)]">
        {/* Header */}
        <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#071016] px-5 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            {scorecard.compromised ? (
              <AlertOctagon className="h-5 w-5 text-[#ff2a55] shrink-0" />
            ) : (
              <ShieldCheck className="h-5 w-5 text-[#00ff66] shrink-0" />
            )}
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-white">
                Forensic Post-Mortem · Attack & Mitigation Scorecard
              </h2>
              <p className="font-mono text-[11px] text-slate-400 truncate">
                Session {scorecard.sessionId} · {scorecard.scenario.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className={`rounded border px-2.5 py-0.5 font-mono text-xs font-bold ${riskBadgeColor}`}>
              POSTURE: {scorecard.overallRisk}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white hover:border-slate-500 cursor-pointer"
              aria-label="Close Scorecard"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
            <div className="rounded-lg border border-slate-800 bg-[#081218] p-3">
              <div className="text-[10px] text-slate-400 uppercase">Stages Succeeded</div>
              <div className="text-lg font-bold text-[#ff2a55] mt-0.5">
                {scorecard.stagesSucceeded} / 5
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#081218] p-3">
              <div className="text-[10px] text-slate-400 uppercase">Stages Mitigated</div>
              <div className="text-lg font-bold text-[#00ff66] mt-0.5">
                {scorecard.stagesBlockedOrMitigated} / 5
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#081218] p-3">
              <div className="text-[10px] text-slate-400 uppercase">Frames Captured</div>
              <div className="text-lg font-bold text-[#00e5ff] mt-0.5">
                {scorecard.totalPacketsCaptured}
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#081218] p-3">
              <div className="text-[10px] text-slate-400 uppercase">PMF Rejected</div>
              <div className="text-lg font-bold text-slate-100 mt-0.5">
                {scorecard.deauthRejectedCount} / {scorecard.deauthAttempts}
              </div>
            </div>
          </div>

          {/* Active Defenses Pills */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Countermeasure Configuration
            </h3>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(DEFENSE_METADATA) as DefenseKey[]).map((key) => {
                const enabled = scorecard.defenses[key];
                return (
                  <div
                    key={key}
                    className={`rounded-md border px-2.5 py-1 font-mono text-[11px] flex items-center gap-1.5 ${
                      enabled
                        ? "border-[#00ff66]/50 bg-[#00ff66]/10 text-[#00ff66]"
                        : "border-slate-800 bg-[#0a1116] text-slate-500"
                    }`}
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    {DEFENSE_METADATA[key].shortLabel}: {enabled ? "ON" : "OFF"}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Kill-Chain Breakdown */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Kill-Chain Stage Breakdown
            </h3>
            <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-[#04090d]">
              {scorecard.steps.map((s) => (
                <div key={s.step} className="p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-white">
                        Step {s.step}: {s.title}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${
                          s.outcome === "succeeded"
                            ? "bg-[#ff2a55]/15 text-[#ff2a55] border border-[#ff2a55]/35"
                            : s.outcome === "blocked" || s.outcome === "mitigated"
                              ? "bg-[#00ff66]/15 text-[#00ff66] border border-[#00ff66]/35"
                              : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        {s.outcome}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">{s.cryptoReason}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recommendations */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Defensive Hardening Recommendations
            </h3>
            <ul className="space-y-1.5 rounded-xl border border-slate-800 bg-[#071016] p-3 text-xs text-slate-300 list-disc list-inside">
              {scorecard.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Footer Export Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#071016] px-5 py-3.5">
          <span className="text-[11px] text-slate-400">
            Generated deterministically via <code className="text-[#00e5ff]">/api/sim/report</code>
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadAuditReport(state, scorecard, "json")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 font-mono text-xs font-semibold text-[#00e5ff] hover:bg-cyan-500/20 transition-colors cursor-pointer"
            >
              <FileCode2 className="h-3.5 w-3.5" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => downloadAuditReport(state, scorecard, "md")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00ff66]/50 bg-[#00ff66]/15 px-3 py-1.5 font-mono text-xs font-semibold text-[#00ff66] hover:bg-[#00ff66]/25 transition-colors cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
              Export Markdown (.md)
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:text-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 hidden" />
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
