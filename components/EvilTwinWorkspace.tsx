"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileCode2,
  FileText,
  Lock,
  Play,
  RadioTower,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Volume2,
  VolumeX,
  Wifi,
  Zap,
} from "lucide-react";
import {
  computeAuditScorecard,
  createInitialSimulationState,
  DEFENSE_METADATA,
  DefenseConfig,
  DefenseKey,
  executeKillChainStep,
  KillChainStepNumber,
  SCENARIOS,
  ScenarioId,
  SimulationState,
} from "@/lib/rf-sim-engine";
import { playTelemetryCue } from "@/lib/telemetry-audio";
import RfTopologyCanvas from "./RfTopologyCanvas";
import VictimPhonePreview from "./VictimPhonePreview";
import PacketSnifferPane from "./PacketSnifferPane";
import AuditScorecardModal, { downloadAuditReport } from "./AuditScorecardPanel";

const DEFAULT_DEFENSES: DefenseConfig = {
  pmf: false,
  wpa3: false,
  hsts: false,
  wireguard: false,
  dnssec: false,
};

const STEP_NUMBERS: KillChainStepNumber[] = [1, 2, 3, 4, 5];

function replayUpToStep(
  scenarioId: ScenarioId,
  defenses: DefenseConfig,
  targetStep: number,
  sessionId: string
): SimulationState {
  let s = createInitialSimulationState(scenarioId, defenses, sessionId);
  for (let step = 1; step <= targetStep; step++) {
    s = executeKillChainStep(s, step as KillChainStepNumber);
  }
  return s;
}

export default function EvilTwinWorkspace() {
  const [simState, setSimState] = useState<SimulationState>(() =>
    createInitialSimulationState("airport-evil-twin", DEFAULT_DEFENSES, "SIM-AIR-80211")
  );
  const [selectedPacketId, setSelectedPacketId] = useState<string | null>(null);
  const [audioEnabled, setAudioEnabled] = useState<boolean>(true);
  const [scorecardOpen, setScorecardOpen] = useState<boolean>(false);
  const autoRunTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const scenario = SCENARIOS[simState.scenarioId];
  const scorecard = useMemo(() => computeAuditScorecard(simState), [simState]);
  const latestPacket = simState.packets[simState.packets.length - 1] ?? null;

  const clearAutoRunTimers = useCallback(() => {
    autoRunTimersRef.current.forEach((t) => clearTimeout(t));
    autoRunTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearAutoRunTimers();
  }, [clearAutoRunTimers]);

  const registerSessionAsync = useCallback(
    async (scenarioId: ScenarioId, defenses: DefenseConfig) => {
      try {
        const res = await fetch("/api/sim/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenarioId, defenses }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { sessionId?: string };
        if (data.sessionId) {
          setSimState((prev) => ({ ...prev, sessionId: data.sessionId! }));
        }
      } catch {
        // Static-host fallback keeps deterministic client session ID
      }
    },
    []
  );

  const handleScenarioChange = (newScenarioId: ScenarioId) => {
    clearAutoRunTimers();
    playTelemetryCue("toggle", audioEnabled);
    const nextSessionId = `SIM-${newScenarioId.slice(0, 3).toUpperCase()}-80211`;
    setSimState(createInitialSimulationState(newScenarioId, simState.defenses, nextSessionId));
    setSelectedPacketId(null);
    void registerSessionAsync(newScenarioId, simState.defenses);
  };

  const handleToggleDefense = (key: DefenseKey) => {
    clearAutoRunTimers();
    playTelemetryCue("toggle", audioEnabled);
    const nextDefenses: DefenseConfig = {
      ...simState.defenses,
      [key]: !simState.defenses[key],
    };

    // Deterministically re-evaluate up to currentStep so user sees instant live defense impact
    const replayed = replayUpToStep(
      simState.scenarioId,
      nextDefenses,
      simState.currentStep,
      simState.sessionId
    );
    setSimState(replayed);
    setSelectedPacketId(null);
  };

  const handleReset = () => {
    clearAutoRunTimers();
    playTelemetryCue("toggle", audioEnabled);
    setSimState(
      createInitialSimulationState(simState.scenarioId, simState.defenses, simState.sessionId)
    );
    setSelectedPacketId(null);
  };

  const triggerStep = useCallback(
    (step: KillChainStepNumber, customCreds?: { username: string; secret: string }) => {
      setSimState((prev) => {
        // Ensure prerequisite steps are populated if user jumps straight to a later step
        let base = prev;
        for (let s = 1; s < step; s++) {
          const sn = s as KillChainStepNumber;
          if (base.stepRecords[sn].outcome === "pending") {
            base = executeKillChainStep(base, sn);
          }
        }
        const updated = executeKillChainStep(base, step, customCreds);

        const outcome = updated.stepRecords[step].outcome;
        if (outcome === "blocked" || outcome === "mitigated") {
          playTelemetryCue("blocked", audioEnabled);
        } else {
          const cueMap: Record<KillChainStepNumber, Parameters<typeof playTelemetryCue>[0]> = {
            1: "recon",
            2: "deauth",
            3: "rogue",
            4: "portal",
            5: "harvest",
          };
          playTelemetryCue(cueMap[step], audioEnabled);
        }

        const last = updated.packets[updated.packets.length - 1];
        if (last) setSelectedPacketId(last.id);
        return updated;
      });
    },
    [audioEnabled]
  );

  const handleAutoRun = () => {
    clearAutoRunTimers();
    const fresh = createInitialSimulationState(
      simState.scenarioId,
      simState.defenses,
      simState.sessionId
    );
    setSimState({ ...fresh, isAutoRunning: true });
    setSelectedPacketId(null);

    STEP_NUMBERS.forEach((step, idx) => {
      const timer = setTimeout(() => {
        triggerStep(step);
        if (step === 5) {
          setSimState((prev) => ({ ...prev, isAutoRunning: false }));
        }
      }, idx * 950 + 180);
      autoRunTimersRef.current.push(timer);
    });
  };

  const activeDefenseCount = Object.values(simState.defenses).filter(Boolean).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#030709] text-slate-100">
      {/* Educational Sandbox Banner */}
      <div className="border-b border-cyan-500/20 bg-gradient-to-r from-[#041118] via-[#071922] to-[#041118] px-4 py-1.5 text-center text-[11px] text-cyan-200/90">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <ShieldCheck className="h-3.5 w-3.5 text-[#00ff66]" />
          <strong>EDUCATIONAL DEFENSIVE SANDBOX:</strong> Isolated browser-based 802.11 RF &amp;
          protocol simulator. Zero live wireless transmission or packet injection occurs.
        </span>
      </div>

      {/* Top Spectrum & Defense Control Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#050b0f]/95 backdrop-blur-md px-4 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Brand & Session Status */}
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#00e5ff]/40 bg-[#00e5ff]/10 shadow-[0_0_15px_rgba(0,229,255,0.2)]">
              <RadioTower className="h-5 w-5 text-[#00e5ff]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-white">
                  EvilTwin-Sim
                </h1>
                <span className="hidden sm:inline-block rounded border border-[#00ff66]/40 bg-[#00ff66]/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#00ff66]">
                  v2.4 RF-LAB
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Interactive Wi-Fi Phishing, 802.11 Deauth &amp; Cryptographic Defense Visualizer
              </p>
            </div>
          </div>

          {/* Scenario Preset Selector + Quick Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#081117] px-2.5 py-1.5">
              <Wifi className="h-3.5 w-3.5 text-[#00e5ff]" />
              <label htmlFor="scenario-select" className="text-[11px] text-slate-400 font-medium">
                Scenario:
              </label>
              <select
                id="scenario-select"
                value={simState.scenarioId}
                onChange={(e) => handleScenarioChange(e.target.value as ScenarioId)}
                className="bg-transparent font-mono text-xs text-white focus:outline-none cursor-pointer"
              >
                {Object.values(SCENARIOS).map((sc) => (
                  <option key={sc.id} value={sc.id} className="bg-[#060d12] text-slate-100">
                    {sc.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setAudioEnabled((v) => !v)}
              title={audioEnabled ? "Mute Telemetry Synth Cues" : "Enable Telemetry Synth Cues"}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                audioEnabled
                  ? "border-[#00e5ff]/40 bg-[#00e5ff]/10 text-[#00e5ff]"
                  : "border-slate-800 bg-[#081117] text-slate-400"
              }`}
            >
              {audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              <span className="hidden md:inline">{audioEnabled ? "RF Audio ON" : "Muted"}</span>
            </button>

            <button
              type="button"
              onClick={() => setScorecardOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#00ff66]/45 bg-[#00ff66]/10 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#00ff66] hover:bg-[#00ff66]/20 transition-colors cursor-pointer"
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              Scorecard &amp; Export
            </button>
          </div>
        </div>

        {/* Interactive Defense Countermeasure Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
              <Shield className="h-3.5 w-3.5 text-[#00e5ff]" />
              Defenses ({activeDefenseCount}/5):
            </span>

            {(Object.keys(DEFENSE_METADATA) as DefenseKey[]).map((key) => {
              const meta = DEFENSE_METADATA[key];
              const enabled = simState.defenses[key];
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleToggleDefense(key)}
                  title={`${meta.label} — ${meta.description}`}
                  className={`group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer ${
                    enabled
                      ? "border-[#00ff66]/70 bg-[#00ff66]/15 text-[#00ff66] shadow-[0_0_12px_rgba(0,255,102,0.16)]"
                      : "border-slate-700/80 bg-[#091218] text-slate-400 hover:border-slate-500 hover:text-slate-200"
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full transition-colors ${
                      enabled ? "bg-[#00ff66]" : "bg-slate-600"
                    }`}
                  />
                  <span>{meta.shortLabel}</span>
                  <span className="font-mono text-[9px] opacity-80">
                    {enabled ? "ON" : "OFF"}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="font-mono text-[10px] text-slate-400 flex items-center gap-2">
            <span>SSID:</span>
            <span className="text-[#00e5ff]">{scenario.ssid}</span>
            <span>|</span>
            <span>POSTURE:</span>
            <span
              className={`font-bold ${
                scorecard.overallRisk === "CRITICAL"
                  ? "text-[#ff2a55]"
                  : scorecard.overallRisk === "HARDENED"
                    ? "text-[#00ff66]"
                    : "text-[#f59e0b]"
              }`}
            >
              {scorecard.overallRisk}
            </span>
          </div>
        </div>
      </header>

      {/* Main Triple-Pane Cyber-Wireless Command Workspace */}
      <main className="flex-1 p-3 sm:p-4 grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-start">
        {/* PANE 1 (Left): Red-Team Attack Kill-Chain Controller */}
        <section className="xl:col-span-3 flex flex-col gap-3 rounded-xl border border-rose-500/20 bg-[#060d12]/95 p-3.5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-[#ff2a55]" />
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
                Red-Team Kill-Chain
              </h2>
            </div>
            <span className="font-mono text-[10px] text-slate-400">
              Step {simState.currentStep}/5
            </span>
          </div>

          {/* Auto-Run & Reset Buttons */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleAutoRun}
              disabled={simState.isAutoRunning}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#ff2a55]/60 bg-[#ff2a55]/15 px-3 py-2 font-mono text-xs font-semibold text-[#ff2a55] hover:bg-[#ff2a55]/25 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              {simState.isAutoRunning ? "Running Kill Chain..." : "Auto-Run Kill Chain"}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-[#091218] px-2.5 py-2 font-mono text-xs text-slate-300 hover:border-slate-500 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>

          {/* Step-by-Step Interactive Attack Buttons */}
          <div className="space-y-2">
            {STEP_NUMBERS.map((stepNum) => {
              const stepInfo = scenario.stepLabels[stepNum];
              const record = simState.stepRecords[stepNum];
              const isDone = record.outcome !== "pending";

              const outcomeStyle =
                record.outcome === "succeeded"
                  ? "border-[#ff2a55]/60 bg-[#1c070d]/85"
                  : record.outcome === "blocked" || record.outcome === "mitigated"
                    ? "border-[#00ff66]/50 bg-[#051810]/85"
                    : "border-slate-800 bg-[#081117] hover:border-cyan-500/45";

              return (
                <button
                  key={stepNum}
                  type="button"
                  onClick={() => triggerStep(stepNum)}
                  className={`w-full rounded-xl border p-2.5 text-left transition-all cursor-pointer ${outcomeStyle}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-white flex items-center gap-1.5">
                      <Zap
                        className={`h-3 w-3 ${
                          record.outcome === "succeeded"
                            ? "text-[#ff2a55]"
                            : record.outcome === "blocked" || record.outcome === "mitigated"
                              ? "text-[#00ff66]"
                              : "text-[#00e5ff]"
                        }`}
                      />
                      Step {stepNum}: {stepInfo.title}
                    </span>

                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase ${
                        record.outcome === "succeeded"
                          ? "bg-[#ff2a55]/20 text-[#ff2a55]"
                          : record.outcome === "blocked" || record.outcome === "mitigated"
                            ? "bg-[#00ff66]/20 text-[#00ff66]"
                            : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {record.outcome === "pending" ? "EXECUTE" : record.outcome}
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-1 leading-snug">
                    {isDone ? record.cryptoReason : stepInfo.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Inline Attack & Mitigation Scorecard Summary */}
          <div className="rounded-xl border border-slate-800 bg-[#04090d] p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
                {scorecard.compromised ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[#ff2a55]" />
                ) : (
                  <Lock className="h-3.5 w-3.5 text-[#00ff66]" />
                )}
                Live Audit Scorecard
              </span>
              <span
                className={`font-mono text-[10px] font-bold ${
                  scorecard.compromised ? "text-[#ff2a55]" : "text-[#00ff66]"
                }`}
              >
                {scorecard.compromised ? "EXFILTRATED" : `${scorecard.stagesBlockedOrMitigated} BLOCKED`}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 font-mono text-[10px]">
              <div className="rounded border border-slate-800 bg-[#081117] px-2 py-1.5">
                <span className="text-slate-500 block">Attack Steps Won</span>
                <span className="text-[#ff2a55] font-bold">{scorecard.stagesSucceeded} / 5</span>
              </div>
              <div className="rounded border border-slate-800 bg-[#081117] px-2 py-1.5">
                <span className="text-slate-500 block">Defense Blocks</span>
                <span className="text-[#00ff66] font-bold">
                  {scorecard.stagesBlockedOrMitigated} / 5
                </span>
              </div>
            </div>

            {simState.harvestedArtifact && simState.harvestedArtifact.type !== "NONE" ? (
              <div className="rounded border border-[#ff2a55]/45 bg-[#1b060b] p-2 font-mono text-[10px] text-rose-200 space-y-0.5">
                <div className="flex items-center gap-1 text-[#ff2a55] font-semibold">
                  <AlertTriangle className="h-3 w-3" />
                  {simState.harvestedArtifact.label}
                </div>
                <div>User: {simState.harvestedArtifact.username}</div>
                <div>Secret: {simState.harvestedArtifact.secretPreview}</div>
              </div>
            ) : (
              <div className="rounded border border-slate-800 bg-[#071016] px-2.5 py-1.5 font-mono text-[10px] text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="h-3 w-3 text-[#00ff66] shrink-0" />
                <span>Zero plaintext credentials leaked.</span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => downloadAuditReport(simState, scorecard, "json")}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-1.5 font-mono text-[10px] font-semibold text-[#00e5ff] hover:bg-cyan-500/20 transition-colors cursor-pointer"
              >
                <FileCode2 className="h-3 w-3" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => downloadAuditReport(simState, scorecard, "md")}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#00ff66]/40 bg-[#00ff66]/10 px-2 py-1.5 font-mono text-[10px] font-semibold text-[#00ff66] hover:bg-[#00ff66]/20 transition-colors cursor-pointer"
              >
                <FileText className="h-3 w-3" />
                Export .MD
              </button>
            </div>
          </div>

          {/* Telemetry Console Log */}
          <div className="rounded-lg border border-slate-800 bg-[#020507] p-2.5 font-mono text-[10px] space-y-1 max-h-[125px] overflow-y-auto">
            {simState.logs.slice(-6).map((line, i) => (
              <div
                key={i}
                className={
                  line.includes("COMPROMISED") || line.includes("captive portal")
                    ? "text-[#ff2a55]"
                    : line.includes("REJECTED") || line.includes("ABORT") || line.includes("neutralized")
                      ? "text-[#00ff66]"
                      : "text-slate-400"
                }
              >
                {line}
              </div>
            ))}
          </div>
        </section>

        {/* PANE 2 (Center): Live RF Topology + Victim Smartphone Viewport */}
        <section className="xl:col-span-5 flex flex-col gap-3.5">
          <RfTopologyCanvas state={simState} latestPacket={latestPacket} />
          <VictimPhonePreview
            key={simState.scenarioId}
            state={simState}
            onSubmitCaptivePortal={(username, secret) =>
              triggerStep(5, { username, secret })
            }
          />
        </section>

        {/* PANE 3 (Right): Live Wireshark-Style 802.11 Packet Sniffer */}
        <section className="xl:col-span-4">
          <PacketSnifferPane
            packets={simState.packets}
            selectedPacketId={selectedPacketId}
            onSelectPacket={setSelectedPacketId}
          />
        </section>
      </main>

      <AuditScorecardModal
        open={scorecardOpen}
        onClose={() => setScorecardOpen(false)}
        scorecard={scorecard}
        state={simState}
      />
    </div>
  );
}
