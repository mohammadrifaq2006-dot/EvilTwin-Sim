"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Radio, ShieldAlert, ShieldCheck, Smartphone, Globe, Wifi, Lock } from "lucide-react";
import {
  CapturedPacket,
  PacketColorType,
  SCENARIOS,
  SimulationState,
  TopologyNodeId,
} from "@/lib/rf-sim-engine";

interface RfTopologyCanvasProps {
  state: SimulationState;
  latestPacket: CapturedPacket | null;
}

interface FlyingPacket {
  id: string;
  from: TopologyNodeId;
  to: TopologyNodeId;
  progress: number;
  speed: number;
  color: string;
  label: string;
  blocked: boolean;
  isTunnel: boolean;
}

const NODE_COORDS: Record<TopologyNodeId, { x: number; y: number }> = {
  legit_ap: { x: 0.2, y: 0.27 },
  rogue_ap: { x: 0.2, y: 0.74 },
  victim: { x: 0.56, y: 0.5 },
  gateway: { x: 0.86, y: 0.5 },
};

const COLOR_MAP: Record<PacketColorType, string> = {
  beacon: "#00ff66",
  deauth: "#ff2a55",
  probe: "#00e5ff",
  dns_http: "#f59e0b",
  tls: "#a855f7",
  vpn: "#00ff66",
  blocked: "#00e5ff",
};

export default function RfTopologyCanvas({ state, latestPacket }: RfTopologyCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const packetsRef = useRef<FlyingPacket[]>([]);
  const lastSeenPacketCount = useRef<number>(0);
  const [selectedNode, setSelectedNode] = useState<TopologyNodeId>("victim");

  const scenario = SCENARIOS[state.scenarioId];

  // Spawn animated packets whenever new frames enter the simulation
  useEffect(() => {
    if (state.packets.length < lastSeenPacketCount.current) {
      packetsRef.current = [];
      lastSeenPacketCount.current = 0;
    }

    const added = state.packets.slice(lastSeenPacketCount.current);
    lastSeenPacketCount.current = state.packets.length;

    added.forEach((pkt, idx) => {
      packetsRef.current.push({
        id: `${pkt.id}-${Date.now()}-${idx}`,
        from: pkt.fromNode,
        to: pkt.toNode,
        progress: -idx * 0.16,
        speed: pkt.colorType === "deauth" ? 0.017 : 0.012,
        color: COLOR_MAP[pkt.colorType],
        label: pkt.protocol,
        blocked: Boolean(pkt.blocked),
        isTunnel: pkt.colorType === "vpn",
      });
    });
  }, [state.packets]);

  // Ambient continuous RF traffic stream matching the current network state
  useEffect(() => {
    const interval = setInterval(() => {
      if (packetsRef.current.length > 14) return;

      // Legit AP periodic beacon
      packetsRef.current.push({
        id: `amb-legit-${Date.now()}`,
        from: "legit_ap",
        to: "victim",
        progress: 0,
        speed: 0.0085,
        color: "#00ff66",
        label: "Beacon",
        blocked: false,
        isTunnel: false,
      });

      if (state.rogueApActive) {
        packetsRef.current.push({
          id: `amb-rogue-${Date.now()}`,
          from: "rogue_ap",
          to: "victim",
          progress: -0.2,
          speed: 0.011,
          color: "#ff2a55",
          label: "Evil Beacon",
          blocked: false,
          isTunnel: false,
        });
      }

      if (state.defenses.wireguard) {
        const viaNode: TopologyNodeId =
          state.victimState === "CONNECTED_ROGUE" ||
          state.victimState === "VPN_PROTECTED" && state.rogueApActive && state.stepRecords[3].outcome === "succeeded"
            ? "rogue_ap"
            : "legit_ap";
        packetsRef.current.push({
          id: `amb-wg-${Date.now()}`,
          from: "victim",
          to: viaNode === "rogue_ap" ? "gateway" : "gateway",
          progress: -0.1,
          speed: 0.011,
          color: "#00e5ff",
          label: "WG ChaCha20",
          blocked: false,
          isTunnel: true,
        });
      }
    }, 1350);

    return () => clearInterval(interval);
  }, [state.rogueApActive, state.defenses.wireguard, state.victimState, state.stepRecords]);

  // HTML5 Canvas render loop
  useEffect(() => {
    let rafId = 0;
    let tick = 0;

    const render = () => {
      tick += 1;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(320, rect.width);
      const height = Math.max(220, rect.height);

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const pt = (id: TopologyNodeId) => ({
        x: NODE_COORDS[id].x * width,
        y: NODE_COORDS[id].y * height,
      });

      const legitPt = pt("legit_ap");
      const roguePt = pt("rogue_ap");
      const victimPt = pt("victim");
      const gwPt = pt("gateway");

      // Draw RF concentric emission rings around Legit AP
      for (let i = 0; i < 3; i++) {
        const phase = ((tick * 0.012 + i * 0.33) % 1);
        const radius = 20 + phase * 62;
        ctx.beginPath();
        ctx.arc(legitPt.x, legitPt.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(0, 255, 102, ${(1 - phase) * 0.28})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Draw stronger RF emission rings around Rogue AP when active
      if (state.rogueApActive || state.rogueSniffingActive) {
        const maxR = state.rogueApActive ? 86 : 45;
        for (let i = 0; i < 3; i++) {
          const phase = ((tick * 0.018 + i * 0.33) % 1);
          const radius = 18 + phase * maxR;
          ctx.beginPath();
          ctx.arc(roguePt.x, roguePt.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle = state.rogueApActive
            ? `rgba(255, 42, 85, ${(1 - phase) * 0.42})`
            : `rgba(245, 158, 11, ${(1 - phase) * 0.25})`;
          ctx.lineWidth = state.rogueApActive ? 1.8 : 1.1;
          ctx.stroke();
        }
      }

      const isVictimOnRogue =
        state.victimState === "CONNECTED_ROGUE" ||
        state.victimState === "PORTAL_INTERCEPT" ||
        state.victimState === "TLS_HSTS_BLOCKED" ||
        state.victimState === "DNSSEC_BLOCKED" ||
        state.victimState === "COMPROMISED" ||
        (state.victimState === "VPN_PROTECTED" && state.rogueApActive && state.stepRecords[3].outcome === "succeeded");

      const isDeauthed = state.victimState === "DEAUTH_DISCONNECTED";

      // Draw Link: Legit AP <-> Victim
      ctx.beginPath();
      ctx.moveTo(legitPt.x, legitPt.y);
      ctx.lineTo(victimPt.x, victimPt.y);
      if (!isVictimOnRogue && !isDeauthed) {
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(0, 255, 102, 0.55)";
        ctx.lineWidth = 2.4;
      } else {
        ctx.setLineDash([5, 6]);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
        ctx.lineWidth = 1.2;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Link: Rogue AP <-> Victim
      ctx.beginPath();
      ctx.moveTo(roguePt.x, roguePt.y);
      ctx.lineTo(victimPt.x, victimPt.y);
      if (isVictimOnRogue) {
        ctx.setLineDash([]);
        ctx.strokeStyle = state.defenses.wireguard
          ? "rgba(245, 158, 11, 0.55)"
          : "rgba(255, 42, 85, 0.72)";
        ctx.lineWidth = 2.6;
      } else if (state.rogueApActive || state.stepRecords[2].outcome === "blocked") {
        ctx.setLineDash([4, 5]);
        ctx.strokeStyle = "rgba(255, 42, 85, 0.32)";
        ctx.lineWidth = 1.5;
      } else {
        ctx.setLineDash([3, 7]);
        ctx.strokeStyle = "rgba(100, 116, 139, 0.16)";
        ctx.lineWidth = 1;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw Link: Victim -> Gateway (or Legit/Rogue -> Gateway)
      ctx.beginPath();
      ctx.moveTo(victimPt.x, victimPt.y);
      ctx.lineTo(gwPt.x, gwPt.y);
      if (state.defenses.wireguard) {
        ctx.strokeStyle = "rgba(0, 229, 255, 0.75)";
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(victimPt.x, victimPt.y);
        ctx.lineTo(gwPt.x, gwPt.y);
        ctx.strokeStyle = "rgba(0, 255, 102, 0.8)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else {
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = isVictimOnRogue
          ? "rgba(255, 42, 85, 0.45)"
          : "rgba(0, 229, 255, 0.4)";
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Draw Rogue sniffing tap line between Legit AP and Rogue AP in Step 1
      if (state.rogueSniffingActive) {
        ctx.beginPath();
        ctx.setLineDash([3, 4]);
        ctx.moveTo(legitPt.x, legitPt.y);
        ctx.lineTo(roguePt.x, roguePt.y);
        ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Advance & draw flying packets
      const nextPackets: FlyingPacket[] = [];
      for (const pkt of packetsRef.current) {
        pkt.progress += pkt.speed;
        if (pkt.progress > 1.05) continue;
        nextPackets.push(pkt);
        if (pkt.progress < 0) continue;

        const pFrom = pt(pkt.from);
        const pTo = pt(pkt.to);

        // If blocked, bounce back at 68% with shield flash
        const effProgress = pkt.blocked && pkt.progress > 0.68
          ? 0.68 - (pkt.progress - 0.68) * 1.4
          : pkt.progress;

        const clamped = Math.max(0, Math.min(1, effProgress));
        const px = pFrom.x + (pTo.x - pFrom.x) * clamped;
        const py = pFrom.y + (pTo.y - pFrom.y) * clamped - Math.sin(clamped * Math.PI) * 14;

        // Glow particle
        ctx.beginPath();
        ctx.arc(px, py, pkt.isTunnel ? 6 : 4.5, 0, Math.PI * 2);
        ctx.fillStyle = pkt.color;
        ctx.shadowColor = pkt.color;
        ctx.shadowBlur = 12;
        ctx.fill();
        ctx.shadowBlur = 0;

        if (pkt.blocked && pkt.progress >= 0.62 && pkt.progress <= 0.85) {
          ctx.beginPath();
          ctx.arc(px, py, 13, 0, Math.PI * 2);
          ctx.strokeStyle = "#00e5ff";
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Tiny crisp packet tag
        ctx.font = "600 9px monospace";
        ctx.fillStyle = pkt.color;
        ctx.fillText(pkt.blocked ? `✕ ${pkt.label}` : pkt.label, px + 8, py - 6);
      }
      packetsRef.current = nextPackets;

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [state.rogueApActive, state.rogueSniffingActive, state.victimState, state.defenses.wireguard, state.stepRecords]);

  const nodeDetails = useMemo(() => {
    const isVictimOnRogue =
      state.victimState === "CONNECTED_ROGUE" ||
      state.victimState === "PORTAL_INTERCEPT" ||
      state.victimState === "TLS_HSTS_BLOCKED" ||
      state.victimState === "DNSSEC_BLOCKED" ||
      state.victimState === "COMPROMISED";

    return {
      legit_ap: {
        title: `Legitimate AP (${scenario.ssid})`,
        mac: scenario.legitBssid,
        meta: `Ch ${scenario.channel} (${scenario.frequencyMhz} MHz) | ${scenario.legitRssi} dBm`,
        status: state.defenses.wpa3 ? "WPA3-SAE + PMF Enforced" : state.defenses.pmf ? "PMF 802.11w Active" : scenario.securityMode,
      },
      rogue_ap: {
        title: `Rogue Evil Twin AP`,
        mac: scenario.rogueBssid,
        meta: state.rogueApActive
          ? `TX ACTIVE | Cloned "${scenario.ssid}" | ${scenario.rogueRssi} dBm`
          : state.rogueSniffingActive
            ? "Monitor Mode Sniffing (Radio Standby)"
            : "Offline / Standby",
        status: state.rogueApActive ? "Broadcasting Stronger RSSI" : "Dormant",
      },
      victim: {
        title: `${scenario.victimName}`,
        mac: scenario.victimMac,
        meta: `IP ${scenario.victimIp} | State: ${state.victimState}`,
        status: isVictimOnRogue
          ? `Associated to Rogue BSSID ${scenario.rogueBssid}`
          : state.victimState === "DEAUTH_DISCONNECTED"
            ? "Disassociated — Scanning"
            : `Associated to Legit BSSID ${scenario.legitBssid}`,
      },
      gateway: {
        title: `Upstream Gateway & DNS`,
        mac: scenario.legitTargetIp,
        meta: `Target: ${scenario.targetDomain}`,
        status: state.defenses.wireguard
          ? "WireGuard ChaCha20 Endpoint (UDP:51820)"
          : state.defenses.dnssec
            ? "DNSSEC Validated Resolver"
            : "Standard Upstream Internet",
      },
    };
  }, [scenario, state.defenses, state.rogueApActive, state.rogueSniffingActive, state.victimState]);

  const isVictimOnRogue =
    state.victimState === "CONNECTED_ROGUE" ||
    state.victimState === "PORTAL_INTERCEPT" ||
    state.victimState === "TLS_HSTS_BLOCKED" ||
    state.victimState === "DNSSEC_BLOCKED" ||
    state.victimState === "COMPROMISED" ||
    (state.victimState === "VPN_PROTECTED" && state.rogueApActive && state.stepRecords[3].outcome === "succeeded");

  const legitPct = Math.max(18, Math.min(100, 100 + scenario.legitRssi));
  const roguePct = state.rogueApActive ? Math.max(25, Math.min(100, 100 + scenario.rogueRssi)) : 8;

  return (
    <div className="flex flex-col rounded-xl border border-cyan-500/20 bg-[#060d12]/90 shadow-[0_0_30px_rgba(0,229,255,0.05)] overflow-hidden">
      {/* Topology Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#071016] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <Radio className="h-4 w-4 text-[#00e5ff]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Live 802.11 RF & Packet Topology
          </span>
          <span className="rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-[#00e5ff] border border-cyan-500/25">
            CH {scenario.channel} · {scenario.frequencyMhz} MHz
          </span>
        </div>

        {/* Packet Legend */}
        <div className="flex flex-wrap items-center gap-2.5 text-[10px] font-mono">
          <span className="flex items-center gap-1 text-[#00ff66]">
            <span className="h-2 w-2 rounded-full bg-[#00ff66]" /> Beacon/VPN
          </span>
          <span className="flex items-center gap-1 text-[#ff2a55]">
            <span className="h-2 w-2 rounded-full bg-[#ff2a55]" /> Deauth/Rogue
          </span>
          <span className="flex items-center gap-1 text-[#00e5ff]">
            <span className="h-2 w-2 rounded-full bg-[#00e5ff]" /> Probe/Shield
          </span>
          <span className="flex items-center gap-1 text-[#f59e0b]">
            <span className="h-2 w-2 rounded-full bg-[#f59e0b]" /> DNS/HTTP
          </span>
        </div>
      </div>

      {/* Interactive Canvas Stage */}
      <div ref={containerRef} className="relative h-[265px] w-full rf-grid-bg select-none overflow-hidden">
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full pointer-events-none" />

        {/* Node 1: Legitimate AP */}
        <button
          type="button"
          onClick={() => setSelectedNode("legit_ap")}
          style={{ left: "20%", top: "27%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-1.5 text-left transition-all backdrop-blur-md ${
            selectedNode === "legit_ap"
              ? "border-[#00ff66] bg-[#041b11]/95 shadow-[0_0_16px_rgba(0,255,102,0.28)]"
              : "border-[#00ff66]/45 bg-[#05140e]/85 hover:border-[#00ff66]"
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Wifi className="h-3.5 w-3.5 text-[#00ff66]" />
            <span className="text-[11px] font-semibold text-[#00ff66]">Legitimate AP</span>
          </div>
          <div className="font-mono text-[10px] text-slate-300 mt-0.5">{scenario.ssid}</div>
          <div className="font-mono text-[9px] text-slate-400">
            Ch {scenario.channel} | {scenario.legitRssi} dBm
          </div>
        </button>

        {/* Node 2: Rogue Evil Twin AP */}
        <button
          type="button"
          onClick={() => setSelectedNode("rogue_ap")}
          style={{ left: "20%", top: "74%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-1.5 text-left transition-all backdrop-blur-md ${
            state.rogueApActive
              ? "border-[#ff2a55] bg-[#21070e]/95 shadow-[0_0_20px_rgba(255,42,85,0.38)]"
              : state.rogueSniffingActive
                ? "border-[#f59e0b]/70 bg-[#1c1406]/90"
                : "border-slate-700/80 bg-[#0a1116]/85 opacity-80"
          } ${selectedNode === "rogue_ap" ? "ring-1 ring-[#ff2a55]" : ""}`}
        >
          <div className="flex items-center gap-1.5">
            <ShieldAlert
              className={`h-3.5 w-3.5 ${
                state.rogueApActive
                  ? "text-[#ff2a55]"
                  : state.rogueSniffingActive
                    ? "text-[#f59e0b]"
                    : "text-slate-400"
              }`}
            />
            <span
              className={`text-[11px] font-semibold ${
                state.rogueApActive ? "text-[#ff2a55]" : "text-slate-200"
              }`}
            >
              Rogue Evil Twin
            </span>
          </div>
          <div className="font-mono text-[10px] text-slate-300 mt-0.5">
            {state.rogueApActive ? `${scenario.ssid} (Clone)` : "Standby Adapter"}
          </div>
          <div className="font-mono text-[9px] text-slate-400">
            {state.rogueApActive
              ? `Ch ${scenario.channel} | ${scenario.rogueRssi} dBm (Stronger!)`
              : state.rogueSniffingActive
                ? "Monitor Mode: Sniffing"
                : "TX Offline (-95 dBm)"}
          </div>
        </button>

        {/* Node 3: Victim Client */}
        <button
          type="button"
          onClick={() => setSelectedNode("victim")}
          style={{ left: "56%", top: "50%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-1.5 text-left transition-all backdrop-blur-md ${
            state.victimState === "COMPROMISED"
              ? "border-[#ff2a55] bg-[#23060d]/95 shadow-[0_0_20px_rgba(255,42,85,0.4)]"
              : state.defenses.wireguard || state.victimState === "PMF_PROTECTED" || state.victimState === "SAE_REJECTED"
                ? "border-[#00e5ff] bg-[#061822]/95 shadow-[0_0_16px_rgba(0,229,255,0.25)]"
                : isVictimOnRogue
                  ? "border-[#f59e0b] bg-[#1e1505]/95"
                  : "border-emerald-500/50 bg-[#061512]/90"
          } ${selectedNode === "victim" ? "ring-1 ring-[#00e5ff]" : ""}`}
        >
          <div className="flex items-center gap-1.5">
            <Smartphone className="h-3.5 w-3.5 text-[#00e5ff]" />
            <span className="text-[11px] font-semibold text-white">{scenario.victimName}</span>
            {state.defenses.wireguard && (
              <Lock className="h-3 w-3 text-[#00ff66]" />
            )}
          </div>
          <div className="font-mono text-[9px] text-slate-300 mt-0.5">{scenario.victimMac}</div>
          <div
            className={`font-mono text-[9px] font-semibold mt-0.5 ${
              state.victimState === "COMPROMISED"
                ? "text-[#ff2a55]"
                : isVictimOnRogue
                  ? "text-[#f59e0b]"
                  : "text-[#00ff66]"
            }`}
          >
            {state.victimState.replace(/_/g, " ")}
          </div>
        </button>

        {/* Node 4: Upstream Gateway */}
        <button
          type="button"
          onClick={() => setSelectedNode("gateway")}
          style={{ left: "86%", top: "50%" }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-1.5 text-left transition-all backdrop-blur-md ${
            selectedNode === "gateway"
              ? "border-[#00e5ff] bg-[#061620]/95"
              : "border-slate-700/80 bg-[#081218]/90 hover:border-cyan-500/50"
          }`}
        >
          <div className="flex items-center gap-1.5">
            {state.defenses.wireguard || state.defenses.dnssec ? (
              <ShieldCheck className="h-3.5 w-3.5 text-[#00ff66]" />
            ) : (
              <Globe className="h-3.5 w-3.5 text-[#00e5ff]" />
            )}
            <span className="text-[11px] font-semibold text-slate-100">Gateway</span>
          </div>
          <div className="font-mono text-[9px] text-slate-400 mt-0.5 truncate max-w-[105px]">
            {scenario.targetDomain}
          </div>
          <div className="font-mono text-[9px] text-[#00e5ff]">
            {state.defenses.wireguard ? "WG:51820" : "HTTPS/DNS"}
          </div>
        </button>

        {/* Latest Packet Toast Overlay */}
        {latestPacket && (
          <div className="absolute right-2.5 top-2 max-w-[270px] rounded border border-slate-700/80 bg-[#03080c]/90 px-2 py-1 font-mono text-[10px] text-slate-300 backdrop-blur">
            <span className="text-[#00e5ff]">#{latestPacket.no}</span>{" "}
            <span
              className={
                latestPacket.blocked
                  ? "text-[#00e5ff] font-semibold"
                  : latestPacket.colorType === "deauth"
                    ? "text-[#ff2a55] font-semibold"
                    : "text-[#00ff66]"
              }
            >
              [{latestPacket.protocol}]
            </span>{" "}
            <span className="truncate inline-block max-w-[165px] align-bottom">
              {latestPacket.info}
            </span>
          </div>
        )}
      </div>

      {/* RSSI Comparison Bar & Selected Node Telemetry */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 border-t border-slate-800/80 bg-[#050b10] px-3.5 py-2.5 text-[11px]">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="text-[#00ff66]">Legit AP ({scenario.legitBssid})</span>
            <span className="text-slate-300">{scenario.legitRssi} dBm</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#00ff66] transition-all duration-500"
              style={{ width: `${legitPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className={state.rogueApActive ? "text-[#ff2a55]" : "text-slate-500"}>
              Rogue AP ({scenario.rogueBssid})
            </span>
            <span className="text-slate-300">
              {state.rogueApActive ? `${scenario.rogueRssi} dBm (DOMINANT)` : "-95 dBm (OFF)"}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                state.rogueApActive ? "bg-[#ff2a55]" : "bg-slate-700"
              }`}
              style={{ width: `${roguePct}%` }}
            />
          </div>
        </div>

        {/* Selected Node Details */}
        <div className="rounded-lg border border-slate-800 bg-[#081117] px-2.5 py-1.5 flex flex-col justify-center">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-semibold uppercase tracking-wide text-[#00e5ff]">
              {nodeDetails[selectedNode].title}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {nodeDetails[selectedNode].mac}
            </span>
          </div>
          <div className="font-mono text-[10px] text-slate-300 mt-0.5">
            {nodeDetails[selectedNode].meta}
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            {nodeDetails[selectedNode].status}
          </div>
        </div>
      </div>
    </div>
  );
}
