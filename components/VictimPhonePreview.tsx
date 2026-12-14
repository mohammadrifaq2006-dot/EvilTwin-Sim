"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
} from "lucide-react";
import { SCENARIOS, SimulationState } from "@/lib/rf-sim-engine";

interface VictimPhonePreviewProps {
  state: SimulationState;
  onSubmitCaptivePortal: (username: string, secret: string) => void;
}

export default function VictimPhonePreview({
  state,
  onSubmitCaptivePortal,
}: VictimPhonePreviewProps) {
  const scenario = SCENARIOS[state.scenarioId];
  const [username, setUsername] = useState(scenario.defaultTestUser);
  const [secret, setSecret] = useState(scenario.defaultTestSecret);

  const handlePortalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmitCaptivePortal(username.trim() || scenario.defaultTestUser, secret || scenario.defaultTestSecret);
  };

  const isWifiDisconnected = state.victimState === "DEAUTH_DISCONNECTED";
  const isRogueConnected =
    state.victimState === "CONNECTED_ROGUE" ||
    state.victimState === "PORTAL_INTERCEPT" ||
    state.victimState === "TLS_HSTS_BLOCKED" ||
    state.victimState === "DNSSEC_BLOCKED" ||
    state.victimState === "COMPROMISED";

  return (
    <div className="flex flex-col rounded-xl border border-slate-800 bg-[#060d12]/90 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-[#071016] px-3.5 py-2">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-[#00e5ff]" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Victim Device Viewport ({scenario.victimName})
          </span>
        </div>
        <span
          className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold border ${
            state.victimState === "COMPROMISED"
              ? "border-[#ff2a55]/50 bg-[#ff2a55]/15 text-[#ff2a55]"
              : state.victimState === "PORTAL_INTERCEPT"
                ? "border-[#f59e0b]/50 bg-[#f59e0b]/15 text-[#f59e0b]"
                : "border-[#00ff66]/40 bg-[#00ff66]/10 text-[#00ff66]"
          }`}
        >
          {state.victimState.replace(/_/g, " ")}
        </span>
      </div>

      {/* Smartphone Frame + Context Side Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 p-3.5 items-center">
        {/* Sleek Embedded Smartphone Bezel */}
        <div className="lg:col-span-7 mx-auto w-full max-w-[335px] rounded-[24px] border-2 border-slate-700/90 bg-[#020507] p-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.75)]">
          {/* Phone Status Bar */}
          <div className="flex items-center justify-between px-3 py-1 text-[10px] font-mono text-slate-300 border-b border-slate-800/70">
            <span>12:18</span>
            <div className="h-2.5 w-14 rounded-full bg-slate-900 border border-slate-800" />
            <div className="flex items-center gap-1.5">
              {state.defenses.wireguard && (
                <span title="WireGuard VPN Active" className="text-[#00ff66]">
                  <KeyRound className="h-3 w-3" />
                </span>
              )}
              {isWifiDisconnected ? (
                <WifiOff className="h-3 w-3 text-[#ff2a55]" />
              ) : (
                <Wifi
                  className={`h-3 w-3 ${
                    isRogueConnected ? "text-[#f59e0b]" : "text-[#00ff66]"
                  }`}
                />
              )}
              <BatteryCharging className="h-3.5 w-3.5 text-slate-300" />
            </div>
          </div>

          {/* Phone Display Screen */}
          <div className="mt-2 min-h-[260px] rounded-2xl bg-[#0b1319] border border-slate-800/80 p-3 flex flex-col justify-between overflow-hidden">
            {/* Case 1: Connected Legit */}
            {state.victimState === "CONNECTED_LEGIT" && (
              <div className="space-y-3 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#00ff66]/15 border border-[#00ff66]/40">
                  <Wifi className="h-5 w-5 text-[#00ff66]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-white">Connected to {scenario.ssid}</p>
                  <p className="font-mono text-[10px] text-slate-400 mt-0.5">
                    BSSID {scenario.legitBssid} · {scenario.legitRssi} dBm
                  </p>
                </div>
                <div className="rounded-lg bg-[#060c10] border border-slate-800 p-2.5 text-left font-mono text-[10px] text-slate-300 space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-500">IPv4 Address</span>
                    <span>{scenario.victimIp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Gateway</span>
                    <span>{scenario.legitGatewayIp}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Link Status</span>
                    <span className="text-[#00ff66]">Online · Healthy</span>
                  </div>
                </div>
              </div>
            )}

            {/* Case 2: PMF Protected */}
            {state.victimState === "PMF_PROTECTED" && (
              <div className="space-y-2.5 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#00e5ff]/15 border border-[#00e5ff]/45">
                  <ShieldCheck className="h-5 w-5 text-[#00e5ff]" />
                </div>
                <p className="text-xs font-semibold text-[#00e5ff]">
                  Connection Uninterrupted (802.11w PMF)
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  OS kernel rejected {state.deauthRejectedCount} spoofed Deauth frames lacking a valid
                  BIP/MMIE cryptographic MIC.
                </p>
                <div className="rounded bg-[#06151c] border border-[#00e5ff]/30 px-2.5 py-1.5 font-mono text-[10px] text-[#00ff66]">
                  Still locked to Legit AP: {scenario.legitBssid}
                </div>
              </div>
            )}

            {/* Case 3: Deauth Disconnected */}
            {state.victimState === "DEAUTH_DISCONNECTED" && (
              <div className="space-y-3 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#ff2a55]/15 border border-[#ff2a55]/45 animate-pulse">
                  <WifiOff className="h-5 w-5 text-[#ff2a55]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#ff2a55]">Wi-Fi Connection Lost</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Received unauthenticated Reason Code 7 Deauth. Scanning for strongest{" "}
                    <span className="font-mono text-slate-200">{scenario.ssid}</span> AP...
                  </p>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full w-2/3 bg-[#ff2a55] animate-pulse" />
                </div>
              </div>
            )}

            {/* Case 4: WPA3-SAE Rejected */}
            {state.victimState === "SAE_REJECTED" && (
              <div className="space-y-2.5 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#00e5ff]/15 border border-[#00e5ff]/50">
                  <Lock className="h-5 w-5 text-[#00e5ff]" />
                </div>
                <p className="text-xs font-semibold text-[#00e5ff]">
                  WPA3-SAE Blocked Rogue AP
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Evil Twin <span className="font-mono">{scenario.rogueBssid}</span> failed Dragonfly
                  ECC mutual authentication. Offline handshake cracking & downgrade prevented.
                </p>
              </div>
            )}

            {/* Case 5: Connected to Rogue AP (before Portal step) */}
            {state.victimState === "CONNECTED_ROGUE" && (
              <div className="space-y-2.5 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#f59e0b]/15 border border-[#f59e0b]/45">
                  <AlertTriangle className="h-5 w-5 text-[#f59e0b]" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#f59e0b]">
                    Auto-Roamed to Evil Twin!
                  </p>
                  <p className="text-[11px] text-slate-300 mt-1">
                    Phone preferred stronger <span className="font-mono">{scenario.rogueRssi} dBm</span>{" "}
                    signal for <span className="font-mono">{scenario.ssid}</span>.
                  </p>
                </div>
                <div className="rounded bg-[#1a1306] border border-[#f59e0b]/35 p-2 font-mono text-[10px] text-amber-200 text-left">
                  <div>Rogue GW: {scenario.rogueGatewayIp}</div>
                  <div>Rogue BSSID: {scenario.rogueBssid}</div>
                  <div>Status: Sign-in to Wi-Fi network</div>
                </div>
              </div>
            )}

            {/* Case 6: Interactive Captive Portal / Phishing Form */}
            {state.victimState === "PORTAL_INTERCEPT" && (
              <form onSubmit={handlePortalSubmit} className="space-y-2">
                <div className="flex items-center justify-between rounded bg-slate-900/90 px-2 py-1 border border-slate-700 font-mono text-[9px] text-[#f59e0b]">
                  <span>http://{scenario.targetDomain}/login</span>
                  <span>NOT SECURE</span>
                </div>
                <div className="rounded-lg bg-slate-100 text-slate-900 p-2.5 space-y-2">
                  <div>
                    <div className="text-[9px] font-bold tracking-wider uppercase text-sky-700">
                      {scenario.portalBrand}
                    </div>
                    <div className="text-xs font-bold leading-tight text-slate-900">
                      {scenario.portalHeadline}
                    </div>
                    <div className="text-[10px] text-slate-600 leading-snug mt-0.5">
                      {scenario.portalSubhead}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      aria-label="Simulated captive portal username"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[10px] text-slate-900 focus:outline-none focus:border-sky-600"
                    />
                    <input
                      type="password"
                      value={secret}
                      onChange={(e) => setSecret(e.target.value)}
                      aria-label="Simulated captive portal password"
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 font-mono text-[10px] text-slate-900 focus:outline-none focus:border-sky-600"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full rounded bg-sky-600 hover:bg-sky-700 py-1.5 text-[11px] font-semibold text-white transition-colors cursor-pointer"
                  >
                    Sign In & Connect (Test)
                  </button>
                </div>
              </form>
            )}

            {/* Case 7: HSTS + Strict HTTPS Browser Block */}
            {state.victimState === "TLS_HSTS_BLOCKED" && (
              <div className="rounded-xl bg-[#290910] border border-[#ff2a55]/70 p-3 space-y-2 my-auto">
                <div className="flex items-center gap-2 text-[#ff2a55]">
                  <ShieldAlert className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-bold">Your connection is not private</span>
                </div>
                <p className="text-[10px] text-red-100/90 leading-relaxed">
                  Attackers might be trying to steal your information from{" "}
                  <span className="font-mono font-semibold">{scenario.targetDomain}</span>.
                </p>
                <div className="rounded bg-black/50 px-2 py-1.5 font-mono text-[10px] text-[#ff2a55] border border-[#ff2a55]/40">
                  NET::ERR_CERT_AUTHORITY_INVALID
                </div>
                <p className="text-[10px] text-slate-300">
                  <strong>HSTS Preload Active:</strong> Chrome blocked click-through because{" "}
                  <span className="font-mono">CN=EvilTwin-SelfSigned-CA</span> is untrusted.
                </p>
              </div>
            )}

            {/* Case 8: DNSSEC Validation Failure */}
            {state.victimState === "DNSSEC_BLOCKED" && (
              <div className="rounded-xl bg-[#071821] border border-[#00e5ff]/60 p-3 space-y-2 my-auto">
                <div className="flex items-center gap-2 text-[#00e5ff]">
                  <ShieldCheck className="h-5 w-5 shrink-0" />
                  <span className="text-xs font-bold">DNSSEC Blocked Hijacked Record</span>
                </div>
                <div className="rounded bg-black/50 px-2 py-1.5 font-mono text-[10px] text-[#00e5ff]">
                  DNS_PROBE_FINISHED_BAD_CONFIG (SERVFAIL)
                </div>
                <p className="text-[10px] text-slate-300 leading-relaxed">
                  Stub resolver discarded rogue IP <span className="font-mono">{scenario.spoofedTargetIp}</span>{" "}
                  for <span className="font-mono">{scenario.targetDomain}</span>: invalid RRSIG signature.
                </p>
              </div>
            )}

            {/* Case 9: WireGuard VPN Protected */}
            {state.victimState === "VPN_PROTECTED" && (
              <div className="space-y-2.5 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#00ff66]/15 border border-[#00ff66]/50">
                  <KeyRound className="h-5 w-5 text-[#00ff66]" />
                </div>
                <p className="text-xs font-semibold text-[#00ff66]">
                  WireGuard VPN Tunnel Sealed
                </p>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {state.rogueApActive
                    ? "Connected to Rogue AP at Layer 2, but all DNS & HTTPS traffic is encrypted inside UDP:51820 (ChaCha20-Poly1305)."
                    : "End-to-end ChaCha20-Poly1305 tunnel active. Rogue DNS and captive portal injection cannot inspect or alter traffic."}
                </p>
                <div className="rounded bg-[#04180f] border border-[#00ff66]/35 px-2.5 py-1.5 font-mono text-[10px] text-[#00ff66]">
                  wg0: 10.8.0.2/32 · Handshake OK
                </div>
              </div>
            )}

            {/* Case 10: Compromised */}
            {state.victimState === "COMPROMISED" && (
              <div className="space-y-2.5 my-auto text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#ff2a55]/20 border border-[#ff2a55]">
                  <AlertTriangle className="h-5 w-5 text-[#ff2a55]" />
                </div>
                <div>
                  <p className="text-xs font-bold text-[#ff2a55]">
                    CREDENTIAL HARVEST SUCCEEDED
                  </p>
                  <p className="text-[10px] text-slate-300 mt-1">
                    Victim saw &ldquo;Connected&rdquo; splash screen while rogue AP exfiltrated plaintext test
                    credentials.
                  </p>
                </div>
                {state.harvestedArtifact && (
                  <div className="rounded bg-[#1f060c] border border-[#ff2a55]/50 p-2 text-left font-mono text-[10px] text-rose-200 space-y-0.5">
                    <div className="text-[#ff2a55] font-semibold">Captured Payload:</div>
                    <div>User: {state.harvestedArtifact.username}</div>
                    <div>Secret: {state.harvestedArtifact.secretPreview}</div>
                  </div>
                )}
              </div>
            )}

            {/* Bottom Navigation Pill */}
            <div className="mt-2 pt-1.5 border-t border-slate-800/60 flex items-center justify-between text-[9px] font-mono text-slate-500">
              <span>{scenario.victimName}</span>
              <span className="flex items-center gap-1">
                <CheckCircle2 className="h-2.5 w-2.5 text-slate-500" />
                Android 15 Sim
              </span>
            </div>
          </div>
        </div>

        {/* Victim Telemetry & Cryptographic Explanation Side Card */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="rounded-lg border border-slate-800 bg-[#081117] p-3 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00e5ff]">
              What the Victim Experiences
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              {state.victimState === "CONNECTED_LEGIT" &&
                `Device is safely associated with ${scenario.ssid} (${scenario.legitBssid}) at ${scenario.legitRssi} dBm.`}
              {state.victimState === "PMF_PROTECTED" &&
                `Even under an active Deauth flood, 802.11w Protected Management Frames force the phone to ignore unauthenticated management frames, keeping the session stable.`}
              {state.victimState === "DEAUTH_DISCONNECTED" &&
                `Spoofed 802.11 Deauth (Reason Code 7) severed the Wi-Fi link. Most mobile OSes immediately scan and auto-reconnect to the highest-RSSI matching SSID.`}
              {state.victimState === "SAE_REJECTED" &&
                `WPA3-SAE prevents the phone from joining an Evil Twin that cannot prove live possession of the network secret via Dragonfly ECC Commit/Confirm.`}
              {state.victimState === "CONNECTED_ROGUE" &&
                `The phone silently roamed to Rogue BSSID ${scenario.rogueBssid} because ${scenario.rogueRssi} dBm outpowers the legitimate AP (${scenario.legitRssi} dBm).`}
              {state.victimState === "PORTAL_INTERCEPT" &&
                `Rogue DHCP/DNS redirected the OS captive portal probe to a realistic phishing screen. Try submitting the test credentials directly inside the phone!`}
              {state.victimState === "TLS_HSTS_BLOCKED" &&
                `Strict HTTPS + HSTS Preload hard-blocked the rogue portal because the attacker cannot forge a valid CA-signed certificate for ${scenario.targetDomain}.`}
              {state.victimState === "DNSSEC_BLOCKED" &&
                `DNSSEC validation caught the spoofed DNS response because the rogue AP lacked the zone's private ECDSA signing key (RRSIG).`}
              {state.victimState === "VPN_PROTECTED" &&
                `WireGuard encapsulates all IP packets inside an authenticated ChaCha20-Poly1305 tunnel, rendering rogue DNS & HTTP injection useless.`}
              {state.victimState === "COMPROMISED" &&
                `Without PMF, WPA3-SAE, DNSSEC, HSTS, or WireGuard, the user's test credentials were captured in plaintext by the Rogue AP.`}
            </p>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#050a0e] p-2.5 font-mono text-[10px] text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Target Domain</span>
              <span className="text-slate-200">{scenario.targetDomain}</span>
            </div>
            <div className="flex justify-between">
              <span>Deauth Frames Sent / Rejected</span>
              <span>
                <span className="text-[#ff2a55]">{state.deauthAttempts}</span> /{" "}
                <span className="text-[#00e5ff]">{state.deauthRejectedCount}</span>
              </span>
            </div>
            <div className="flex justify-between">
              <span>Frames Captured</span>
              <span className="text-[#00ff66]">{state.packets.length}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
