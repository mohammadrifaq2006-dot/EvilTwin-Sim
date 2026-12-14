"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Activity, Binary, ChevronDown, ChevronRight, Filter, Layers, Search } from "lucide-react";
import { CapturedPacket, PacketCategory } from "@/lib/rf-sim-engine";

interface PacketSnifferPaneProps {
  packets: CapturedPacket[];
  selectedPacketId: string | null;
  onSelectPacket: (id: string) => void;
}

type FilterOption = "ALL" | PacketCategory;

const FILTER_OPTIONS: FilterOption[] = ["ALL", "802.11 MGMT", "DNS/HTTP", "TLS/VPN"];

export default function PacketSnifferPane({
  packets,
  selectedPacketId,
  onSelectPacket,
}: PacketSnifferPaneProps) {
  const [filter, setFilter] = useState<FilterOption>("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [expandedLayer, setExpandedLayer] = useState<"radiotap" | "mac" | "upper" | "all">("all");
  const tableEndRef = useRef<HTMLTableRowElement | null>(null);

  const filteredPackets = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return packets.filter((pkt) => {
      if (filter !== "ALL" && pkt.category !== filter) return false;
      if (!q) return true;
      return (
        pkt.protocol.toLowerCase().includes(q) ||
        pkt.source.toLowerCase().includes(q) ||
        pkt.destination.toLowerCase().includes(q) ||
        pkt.info.toLowerCase().includes(q)
      );
    });
  }, [packets, filter, searchTerm]);

  const activePacket = useMemo(() => {
    if (selectedPacketId) {
      const found = packets.find((p) => p.id === selectedPacketId);
      if (found) return found;
    }
    return filteredPackets[filteredPackets.length - 1] ?? packets[packets.length - 1] ?? null;
  }, [packets, filteredPackets, selectedPacketId]);

  useEffect(() => {
    tableEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [packets.length]);

  const rowBadgeStyle = (pkt: CapturedPacket) => {
    if (pkt.blocked) return "text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/35";
    switch (pkt.colorType) {
      case "deauth":
        return "text-[#ff2a55] bg-[#ff2a55]/12 border-[#ff2a55]/35";
      case "beacon":
      case "vpn":
        return "text-[#00ff66] bg-[#00ff66]/10 border-[#00ff66]/35";
      case "dns_http":
        return "text-[#f59e0b] bg-[#f59e0b]/12 border-[#f59e0b]/35";
      default:
        return "text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/30";
    }
  };

  return (
    <aside className="flex flex-col rounded-xl border border-slate-800 bg-[#060d12]/95 overflow-hidden h-full min-h-[620px]">
      {/* Sniffer Top Bar */}
      <div className="border-b border-slate-800/80 bg-[#071016] px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-[#00ff66]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-100">
              Live 802.11 Packet Sniffer
            </h2>
          </div>
          <span className="rounded bg-[#00ff66]/10 border border-[#00ff66]/30 px-2 py-0.5 font-mono text-[10px] text-[#00ff66]">
            wlan0mon · {filteredPackets.length}/{packets.length} frames
          </span>
        </div>

        {/* Filter Pills & Search */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Filter className="h-3 w-3 text-slate-500 mr-0.5" />
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium transition-colors cursor-pointer border ${
                filter === opt
                  ? "border-[#00e5ff] bg-[#00e5ff]/15 text-[#00e5ff]"
                  : "border-slate-800 bg-[#0a131a] text-slate-400 hover:text-slate-200"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter MAC, IP, SSID, PMF, DNS, HTTP..."
            className="w-full rounded-md border border-slate-800 bg-[#030709] pl-7 pr-2.5 py-1 font-mono text-[11px] text-slate-200 placeholder:text-slate-600 focus:border-[#00e5ff]/60 focus:outline-none"
          />
        </div>
      </div>

      {/* Wireshark-Style Frame Table */}
      <div className="flex-1 min-h-[240px] max-h-[340px] overflow-auto border-b border-slate-800/90">
        <table className="w-full border-collapse text-left font-mono text-[10px]">
          <thead className="sticky top-0 z-10 bg-[#09131a] text-slate-400 border-b border-slate-800">
            <tr>
              <th className="px-2 py-1.5 font-semibold w-9">No.</th>
              <th className="px-2 py-1.5 font-semibold w-20">Time</th>
              <th className="px-2 py-1.5 font-semibold w-24">Protocol</th>
              <th className="px-2 py-1.5 font-semibold">Source</th>
              <th className="px-2 py-1.5 font-semibold">Dest</th>
              <th className="px-2 py-1.5 font-semibold">Info</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/50">
            {filteredPackets.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  No frames match current filter.
                </td>
              </tr>
            ) : (
              filteredPackets.map((pkt) => {
                const isSelected = activePacket?.id === pkt.id;
                return (
                  <tr
                    key={pkt.id}
                    onClick={() => onSelectPacket(pkt.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#00e5ff]/12 text-white"
                        : pkt.blocked
                          ? "bg-[#00e5ff]/[0.03] hover:bg-slate-800/50 text-slate-300"
                          : pkt.colorType === "deauth"
                            ? "bg-[#ff2a55]/[0.04] hover:bg-[#ff2a55]/10 text-slate-200"
                            : "hover:bg-slate-800/40 text-slate-300"
                    }`}
                  >
                    <td className="px-2 py-1.5 text-slate-400">{pkt.no}</td>
                    <td className="px-2 py-1.5 text-slate-400 whitespace-nowrap">{pkt.timestamp}</td>
                    <td className="px-2 py-1.5 whitespace-nowrap">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[9px] font-semibold ${rowBadgeStyle(
                          pkt
                        )}`}
                      >
                        {pkt.protocol}
                      </span>
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-slate-200 max-w-[115px] truncate">
                      {pkt.source}
                    </td>
                    <td className="px-2 py-1.5 whitespace-nowrap text-slate-400 max-w-[115px] truncate">
                      {pkt.destination}
                    </td>
                    <td className="px-2 py-1.5 text-slate-300 max-w-[210px] truncate" title={pkt.info}>
                      {pkt.info}
                    </td>
                  </tr>
                );
              })
            )}
            <tr ref={tableEndRef} />
          </tbody>
        </table>
      </div>

      {/* Bottom Hex & Frame Header Inspector */}
      <div className="flex flex-col bg-[#04090d] p-3 space-y-2.5 overflow-auto max-h-[340px]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Layers className="h-3.5 w-3.5 text-[#00e5ff]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-200">
              Frame & Hex Inspector
            </span>
          </div>
          {activePacket && (
            <span className="font-mono text-[10px] text-slate-400">
              Frame #{activePacket.no} · {activePacket.length} bytes · RSSI{" "}
              <span className="text-[#00ff66]">{activePacket.header.radiotap.rssiDbm} dBm</span>
            </span>
          )}
        </div>

        {activePacket ? (
          <>
            {/* Decoded Layer Accordions */}
            <div className="space-y-1.5 font-mono text-[10px]">
              {/* Layer 1 Radiotap */}
              <div className="rounded border border-slate-800 bg-[#071016]">
                <button
                  type="button"
                  onClick={() => setExpandedLayer(expandedLayer === "radiotap" ? "all" : "radiotap")}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[#00e5ff] cursor-pointer"
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {expandedLayer === "radiotap" || expandedLayer === "all" ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    Radiotap Header (L1 Physical RF)
                  </span>
                  <span className="text-slate-400">
                    Ch {activePacket.header.radiotap.channel} · {activePacket.header.radiotap.rssiDbm} dBm
                  </span>
                </button>
                {(expandedLayer === "radiotap" || expandedLayer === "all") && (
                  <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 border-t border-slate-800/80 px-3 py-1.5 text-slate-300">
                    <div>Signal RSSI: {activePacket.header.radiotap.rssiDbm} dBm</div>
                    <div>Freq: {activePacket.header.radiotap.frequencyMhz} MHz</div>
                    <div>Data Rate: {activePacket.header.radiotap.dataRateMbps} Mbps</div>
                    <div>{activePacket.header.radiotap.antenna}</div>
                  </div>
                )}
              </div>

              {/* Layer 2 IEEE 802.11 Frame Control */}
              <div className="rounded border border-slate-800 bg-[#071016]">
                <button
                  type="button"
                  onClick={() => setExpandedLayer(expandedLayer === "mac" ? "all" : "mac")}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[#00ff66] cursor-pointer"
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {expandedLayer === "mac" || expandedLayer === "all" ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    IEEE 802.11 Frame Control ({activePacket.header.mac80211.frameControl})
                  </span>
                  <span className="text-slate-400">{activePacket.header.mac80211.typeSubtype}</span>
                </button>
                {(expandedLayer === "mac" || expandedLayer === "all") && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-0.5 border-t border-slate-800/80 px-3 py-1.5 text-slate-300">
                    <div>BSSID: {activePacket.header.mac80211.bssid}</div>
                    <div>Protected Flag: {activePacket.header.mac80211.protectedFrame ? "1 (Encrypted)" : "0 (Clear)"}</div>
                    <div>Src MAC: {activePacket.header.mac80211.srcMac}</div>
                    <div>Dst MAC: {activePacket.header.mac80211.dstMac}</div>
                    <div>DS Flags: {activePacket.header.mac80211.dsStatus}</div>
                    <div>Seq: {activePacket.header.mac80211.seqControl}</div>
                  </div>
                )}
              </div>

              {/* Upper Layer Payload */}
              <div className="rounded border border-slate-800 bg-[#071016]">
                <button
                  type="button"
                  onClick={() => setExpandedLayer(expandedLayer === "upper" ? "all" : "upper")}
                  className="flex w-full items-center justify-between px-2.5 py-1 text-left text-[#f59e0b] cursor-pointer"
                >
                  <span className="flex items-center gap-1 font-semibold">
                    {expandedLayer === "upper" || expandedLayer === "all" ? (
                      <ChevronDown className="h-3 w-3" />
                    ) : (
                      <ChevronRight className="h-3 w-3" />
                    )}
                    Decoded Protocol Fields ({activePacket.protocol})
                  </span>
                </button>
                {(expandedLayer === "upper" || expandedLayer === "all") && (
                  <div className="border-t border-slate-800/80 px-3 py-1.5 space-y-0.5 text-slate-300">
                    {Object.entries(activePacket.header.upperLayer).map(([k, v]) => (
                      <div key={k} className="flex flex-wrap gap-1.5">
                        <span className="text-slate-500">{k}:</span>
                        <span className={activePacket.blocked ? "text-[#00e5ff]" : "text-slate-200"}>
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Raw Hex Dump */}
            <div className="rounded border border-slate-800 bg-[#020507] p-2.5">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                <Binary className="h-3 w-3 text-[#00e5ff]" />
                Raw 802.11 Frame Hex Dump
              </div>
              <pre className="overflow-x-auto font-mono text-[10px] leading-relaxed text-[#00ff66]/90">
                {activePacket.hexDump}
              </pre>
            </div>
          </>
        ) : (
          <div className="py-6 text-center text-xs text-slate-500">
            Select a captured frame above to inspect its 802.11 headers and raw hex bytes.
          </div>
        )}
      </div>
    </aside>
  );
}
