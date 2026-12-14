// EvilTwin-Sim — Deterministic 802.11 Wireless Attack & Defense Simulation Engine
// Educational & defensive wireless security training simulation (no real RF/network hardware access).

export type ScenarioId = "airport-evil-twin" | "corporate-wpa2-downgrade" | "coffeeshop-dns-spoof";

export type DefenseKey = "pmf" | "wpa3" | "hsts" | "wireguard" | "dnssec";

export interface DefenseConfig {
  pmf: boolean;       // 802.11w Protected Management Frames
  wpa3: boolean;      // WPA3-SAE (Simultaneous Authentication of Equals)
  hsts: boolean;      // Strict HTTPS + HSTS Preload
  wireguard: boolean; // Encrypted WireGuard VPN Tunnel
  dnssec: boolean;    // DNSSEC RRSIG Validation
}

export type KillChainStepNumber = 1 | 2 | 3 | 4 | 5;

export type StepOutcome = "pending" | "active" | "succeeded" | "blocked" | "mitigated";

export type PacketCategory = "802.11 MGMT" | "DNS/HTTP" | "TLS/VPN";

export type PacketColorType =
  | "beacon"
  | "deauth"
  | "probe"
  | "dns_http"
  | "tls"
  | "vpn"
  | "blocked";

export type TopologyNodeId = "victim" | "legit_ap" | "rogue_ap" | "gateway";

export type VictimConnectionState =
  | "CONNECTED_LEGIT"
  | "DEAUTH_DISCONNECTED"
  | "ROAMING_ROGUE"
  | "CONNECTED_ROGUE"
  | "PORTAL_INTERCEPT"
  | "TLS_HSTS_BLOCKED"
  | "DNSSEC_BLOCKED"
  | "VPN_PROTECTED"
  | "COMPROMISED"
  | "PMF_PROTECTED"
  | "SAE_REJECTED";

export interface ScenarioSpec {
  id: ScenarioId;
  shortLabel: string;
  name: string;
  subtitle: string;
  ssid: string;
  channel: number;
  frequencyMhz: number;
  securityMode: string;
  legitBssid: string;
  legitRssi: number;
  rogueBssid: string;
  rogueRssi: number;
  victimName: string;
  victimMac: string;
  victimIp: string;
  legitGatewayIp: string;
  rogueGatewayIp: string;
  targetDomain: string;
  legitTargetIp: string;
  spoofedTargetIp: string;
  portalBrand: string;
  portalHeadline: string;
  portalSubhead: string;
  defaultTestUser: string;
  defaultTestSecret: string;
  stepLabels: Record<KillChainStepNumber, { title: string; summary: string }>;
}

export interface PacketFrameHeader {
  radiotap: {
    rssiDbm: number;
    channel: number;
    frequencyMhz: number;
    dataRateMbps: number;
    antenna: string;
  };
  mac80211: {
    frameControl: string;
    typeSubtype: string;
    dsStatus: string;
    protectedFrame: boolean;
    durationUs: number;
    bssid: string;
    srcMac: string;
    dstMac: string;
    seqControl: string;
  };
  upperLayer: Record<string, string>;
}

export interface CapturedPacket {
  id: string;
  no: number;
  timestamp: string;
  protocol: string;
  category: PacketCategory;
  colorType: PacketColorType;
  source: string;
  destination: string;
  fromNode: TopologyNodeId;
  toNode: TopologyNodeId;
  info: string;
  length: number;
  blocked?: boolean;
  header: PacketFrameHeader;
  hexDump: string;
}

export interface StepAuditRecord {
  step: KillChainStepNumber;
  title: string;
  outcome: StepOutcome;
  defenseTriggered?: DefenseKey[];
  cryptoReason: string;
  timestamp: string;
}

export interface HarvestedArtifact {
  type: "CREDENTIALS" | "PMKID_HANDSHAKE" | "SESSION_COOKIE" | "NONE";
  label: string;
  username?: string;
  secretPreview?: string;
  targetHost: string;
  capturedAt: string;
}

export interface SimulationState {
  sessionId: string;
  scenarioId: ScenarioId;
  defenses: DefenseConfig;
  currentStep: number; // 0..5
  isAutoRunning: boolean;
  victimState: VictimConnectionState;
  legitApActive: boolean;
  rogueApActive: boolean;
  rogueSniffingActive: boolean;
  victimRssiLegit: number;
  victimRssiRogue: number;
  deauthAttempts: number;
  deauthRejectedCount: number;
  stepRecords: Record<KillChainStepNumber, StepAuditRecord>;
  packets: CapturedPacket[];
  harvestedArtifact: HarvestedArtifact | null;
  portalSubmitted: boolean;
  logs: string[];
}

export const DEFENSE_METADATA: Record<
  DefenseKey,
  {
    key: DefenseKey;
    label: string;
    shortLabel: string;
    standard: string;
    description: string;
    cryptoMechanism: string;
  }
> = {
  pmf: {
    key: "pmf",
    label: "802.11w Protected Management Frames (PMF)",
    shortLabel: "802.11w PMF",
    standard: "IEEE 802.11w / BIP-CMAC-128",
    description: "Authenticates unicast & broadcast management frames (Deauth/Disassoc).",
    cryptoMechanism:
      "Requires a valid Management MIC Information Element (MMIE) computed with the Integrity Group Temporal Key (IGTK) via AES-128-CMAC (BIP).",
  },
  wpa3: {
    key: "wpa3",
    label: "WPA3-SAE (Simultaneous Auth of Equals)",
    shortLabel: "WPA3-SAE",
    standard: "IEEE 802.11-2020 / Dragonfly ECC",
    description: "Prevents offline PSK dictionary cracking & Evil Twin downgrade.",
    cryptoMechanism:
      "Uses Dragonfly zero-knowledge Ephemeral Elliptic-Curve Diffie-Hellman (P-256) Commit/Confirm frames; no static handshake crackable offline.",
  },
  hsts: {
    key: "hsts",
    label: "Strict HTTPS + HSTS Preload",
    shortLabel: "HTTPS + HSTS",
    standard: "RFC 6797 + TLS 1.3 PKI",
    description: "Blocks SSL-strip downgrades and hard-fails untrusted portal certs.",
    cryptoMechanism:
      "Browser enforces strict TLS 1.3 X.509 chain validation pinned by HSTS preload; self-signed rogue certificates trigger fatal NET::ERR_CERT_AUTHORITY_INVALID.",
  },
  wireguard: {
    key: "wireguard",
    label: "WireGuard VPN Tunnel",
    shortLabel: "WireGuard VPN",
    standard: "Noise_IKpsk2 / ChaCha20-Poly1305",
    description: "Encrypts all Layer-3 IP packets end-to-end across untrusted Wi-Fi.",
    cryptoMechanism:
      "Encapsulates IPv4/IPv6 payloads inside authenticated ChaCha20-Poly1305 UDP:51820 datagrams using Curve25519 ephemeral keys.",
  },
  dnssec: {
    key: "dnssec",
    label: "DNSSEC RRSIG Validation",
    shortLabel: "DNSSEC",
    standard: "RFC 4033 / ECDSAP256SHA256",
    description: "Cryptographically verifies DNS A/AAAA responses against rogue hijacks.",
    cryptoMechanism:
      "Validating resolver verifies RRSIG cryptographic signatures up to the root Trust Anchor; forged rogue AP DNS replies fail signature check (SERVFAIL).",
  },
};

export const SCENARIOS: Record<ScenarioId, ScenarioSpec> = {
  "airport-evil-twin": {
    id: "airport-evil-twin",
    shortLabel: "Scenario 1: Airport Evil Twin",
    name: "Scenario 1: Airport Free Wi-Fi Evil Twin",
    subtitle: "Captive Portal Credential Harvest via Rogue SSID Clone",
    ssid: "Nexus_Airport_Free",
    channel: 6,
    frequencyMhz: 2437,
    securityMode: "Open / OWE-Transition + Captive Portal",
    legitBssid: "AA:14:9B:02:88:1C",
    legitRssi: -64,
    rogueBssid: "DE:AD:BE:EF:42:09",
    rogueRssi: -31,
    victimName: "iQOO-12-Client",
    victimMac: "7C:8B:CA:19:4D:E2",
    victimIp: "10.42.0.108",
    legitGatewayIp: "10.42.0.1",
    rogueGatewayIp: "192.168.66.1",
    targetDomain: "portal.nexusairport.aero",
    legitTargetIp: "198.51.100.44",
    spoofedTargetIp: "192.168.66.1",
    portalBrand: "NEXUS INTERNATIONAL AIRPORT",
    portalHeadline: "Complimentary Passenger Wi-Fi",
    portalSubhead: "Authenticate with your airline or corporate SSO to unlock high-speed terminal internet.",
    defaultTestUser: "alex.mercer@skyline-corp.test",
    defaultTestSecret: "SkyLine#Demo2026!",
    stepLabels: {
      1: {
        title: "Recon & Beacon Sniff",
        summary: "Scan Channel 6 for target SSID Nexus_Airport_Free (AA:14:9B:02:88:1C).",
      },
      2: {
        title: "Broadcast Deauth Frames",
        summary: "Inject spoofed 802.11 Deauth (Reason 7) to knock iQOO-12-Client offline.",
      },
      3: {
        title: "Spin Up Rogue Evil Twin AP",
        summary: "Clone Nexus_Airport_Free at -31 dBm to win client auto-roam heuristic.",
      },
      4: {
        title: "Trigger Captive Portal & DNS Hijack",
        summary: "Intercept HTTP captive probe & spoof DNS to serve fake Wi-Fi login.",
      },
      5: {
        title: "Harvest Credentials / Analyze Impact",
        summary: "Capture victim SSO credentials or log exact cryptographic defense failure.",
      },
    },
  },
  "corporate-wpa2-downgrade": {
    id: "corporate-wpa2-downgrade",
    shortLabel: "Scenario 2: Corporate WPA2-PSK",
    name: "Scenario 2: Corporate WPA2-PSK Deauth + Rogue AP",
    subtitle: "4-Way Handshake Capture, Downgrade & Admin Portal Phish",
    ssid: "CorpNet-Internal-5G",
    channel: 36,
    frequencyMhz: 5180,
    securityMode: "WPA2-PSK (CCMP-128)",
    legitBssid: "00:25:9C:8F:12:4A",
    legitRssi: -58,
    rogueBssid: "C0:FF:EE:BA:AD:01",
    rogueRssi: -29,
    victimName: "iQOO-12-Client",
    victimMac: "7C:8B:CA:19:4D:E2",
    victimIp: "172.16.20.54",
    legitGatewayIp: "172.16.20.1",
    rogueGatewayIp: "172.16.99.1",
    targetDomain: "sso.corpnet-internal.local",
    legitTargetIp: "172.16.1.10",
    spoofedTargetIp: "172.16.99.1",
    portalBrand: "CORPNET IT SECURITY",
    portalHeadline: "WPA2 Wireless Key Rotation Required",
    portalSubhead: "Your endpoint certificate expired. Re-enter your domain passphrase to restore CorpNet-Internal-5G.",
    defaultTestUser: "m.chen@corpnet-demo.test",
    defaultTestSecret: "CorpNet-PSK-Sim99!",
    stepLabels: {
      1: {
        title: "Recon & Beacon Sniff",
        summary: "Fingerprint CorpNet-Internal-5G RSN IE (00:25:9C:8F:12:4A, Ch 36).",
      },
      2: {
        title: "Broadcast Deauth Frames",
        summary: "Force EAPOL 4-way re-authentication by deauthenticating associated client.",
      },
      3: {
        title: "Spin Up Rogue Evil Twin AP",
        summary: "Broadcast rogue CorpNet-Internal-5G (-29 dBm) soliciting WPA downgrade.",
      },
      4: {
        title: "Trigger Captive Portal & DNS Hijack",
        summary: "Serve fake IT firmware / WPA key verification portal over hijacked DNS.",
      },
      5: {
        title: "Harvest Credentials / Analyze Impact",
        summary: "Collect EAPOL PMKID / PSK submission or record SAE/HSTS/VPN defense block.",
      },
    },
  },
  "coffeeshop-dns-spoof": {
    id: "coffeeshop-dns-spoof",
    shortLabel: "Scenario 3: Coffee Shop DNS Spoof",
    name: "Scenario 3: Coffee Shop DNS Spoof + HTTP Downgrade",
    subtitle: "In-Path Rogue AP DNS Poisoning & SSL-Strip Session Hijack",
    ssid: "RoastAndBean_Guest",
    channel: 1,
    frequencyMhz: 2412,
    securityMode: "Open Guest Wi-Fi",
    legitBssid: "F4:92:BF:31:7E:02",
    legitRssi: -67,
    rogueBssid: "FA:CE:B0:0C:13:37",
    rogueRssi: -33,
    victimName: "iQOO-12-Client",
    victimMac: "7C:8B:CA:19:4D:E2",
    victimIp: "192.168.88.142",
    legitGatewayIp: "192.168.88.1",
    rogueGatewayIp: "192.168.137.1",
    targetDomain: "vault.northstarbank.example",
    legitTargetIp: "203.0.113.80",
    spoofedTargetIp: "192.168.137.1",
    portalBrand: "NORTHSTAR WEB VAULT",
    portalHeadline: "Session Verification (HTTP Downgrade)",
    portalSubhead: "Please re-authenticate your session token to continue accessing NorthStar Bank.",
    defaultTestUser: "j.doe@northstar-demo.test",
    defaultTestSecret: "TokenAuth#Demo77",
    stepLabels: {
      1: {
        title: "Recon & Beacon Sniff",
        summary: "Discover RoastAndBean_Guest on Ch 1 (F4:92:BF:31:7E:02, -67 dBm).",
      },
      2: {
        title: "Broadcast Deauth Frames",
        summary: "Disrupt active TCP streams with spoofed 802.11 Deauth burst.",
      },
      3: {
        title: "Spin Up Rogue Evil Twin AP",
        summary: "Launch evil twin AP at -33 dBm acting as malicious DHCP/DNS gateway.",
      },
      4: {
        title: "Trigger Captive Portal & DNS Hijack",
        summary: "Poison DNS A-record for vault.northstarbank.example & attempt SSL-strip.",
      },
      5: {
        title: "Harvest Credentials / Analyze Impact",
        summary: "Hijack downgraded session cookie & credentials or show DNSSEC/HSTS/VPN shield.",
      },
    },
  },
};

function formatSimTime(index: number): string {
  const ms = index * 147;
  const secs = Math.floor(ms / 1000) % 60;
  const mins = Math.floor(ms / 60000) % 60;
  const remMs = ms % 1000;
  return `00:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(remMs).padStart(3, "0")}`;
}

function deterministicByte(seed: string, offset: number): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  hash ^= offset * 2654435761;
  return Math.abs(hash) % 256;
}

export function buildHexDump(seed: string, asciiPreview: string, prefixBytes: number[]): string {
  const bytes: number[] = [...prefixBytes];
  const asciiBytes = Array.from(asciiPreview).map((c) => c.charCodeAt(0) & 0xff);
  for (const b of asciiBytes) {
    if (bytes.length >= 64) break;
    bytes.push(b);
  }
  while (bytes.length < 48) {
    bytes.push(deterministicByte(seed, bytes.length));
  }

  const lines: string[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const chunk = bytes.slice(offset, offset + 16);
    const hexPart1 = chunk
      .slice(0, 8)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
    const hexPart2 = chunk
      .slice(8, 16)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join(" ");
    const asciiPart = chunk
      .map((b) => (b >= 32 && b <= 126 ? String.fromCharCode(b) : "."))
      .join("");
    lines.push(
      `${offset.toString(16).padStart(4, "0")}   ${hexPart1.padEnd(23, " ")}  ${hexPart2.padEnd(23, " ")}   |${asciiPart}|`
    );
  }
  return lines.join("\n");
}

function macToBytes(mac: string): number[] {
  return mac.split(":").map((part) => parseInt(part, 16) || 0);
}

function createPacket(
  no: number,
  params: {
    protocol: string;
    category: PacketCategory;
    colorType: PacketColorType;
    source: string;
    destination: string;
    fromNode: TopologyNodeId;
    toNode: TopologyNodeId;
    info: string;
    rssiDbm: number;
    channel: number;
    frequencyMhz: number;
    frameControl: string;
    typeSubtype: string;
    dsStatus: string;
    protectedFrame: boolean;
    bssid: string;
    srcMac: string;
    dstMac: string;
    upperLayer: Record<string, string>;
    asciiSeed: string;
    blocked?: boolean;
    length?: number;
  }
): CapturedPacket {
  const fcBytes = params.frameControl.startsWith("0x")
    ? [
        parseInt(params.frameControl.slice(2, 4), 16) || 0x80,
        parseInt(params.frameControl.slice(4, 6), 16) || 0x00,
      ]
    : [0x80, 0x00];

  const prefixBytes = [
    ...fcBytes,
    0x3a,
    0x01,
    ...macToBytes(params.dstMac).slice(0, 6),
    ...macToBytes(params.srcMac).slice(0, 6),
    ...macToBytes(params.bssid).slice(0, 6),
  ];

  const seqNum = (100 + no * 17) % 4096;
  return {
    id: `pkt-${no}-${params.protocol.replace(/[^a-zA-Z0-9]/g, "")}`,
    no,
    timestamp: formatSimTime(no),
    protocol: params.protocol,
    category: params.category,
    colorType: params.colorType,
    source: params.source,
    destination: params.destination,
    fromNode: params.fromNode,
    toNode: params.toNode,
    info: params.info,
    length: params.length ?? 64 + ((no * 23) % 210),
    blocked: params.blocked,
    header: {
      radiotap: {
        rssiDbm: params.rssiDbm,
        channel: params.channel,
        frequencyMhz: params.frequencyMhz,
        dataRateMbps: params.channel > 14 ? 866.7 : 54.0,
        antenna: "Ant-0 (Monitor Mode)",
      },
      mac80211: {
        frameControl: params.frameControl,
        typeSubtype: params.typeSubtype,
        dsStatus: params.dsStatus,
        protectedFrame: params.protectedFrame,
        durationUs: params.blocked ? 0 : 314,
        bssid: params.bssid,
        srcMac: params.srcMac,
        dstMac: params.dstMac,
        seqControl: `0x${seqNum.toString(16).padStart(4, "0")} (Seq=${seqNum})`,
      },
      upperLayer: params.upperLayer,
    },
    hexDump: buildHexDump(`${no}-${params.protocol}`, params.asciiSeed, prefixBytes),
  };
}

export function createInitialStepRecords(scenario: ScenarioSpec): Record<KillChainStepNumber, StepAuditRecord> {
  return {
    1: {
      step: 1,
      title: scenario.stepLabels[1].title,
      outcome: "pending",
      cryptoReason: "Awaiting passive monitor-mode beacon scan.",
      timestamp: "--:--:--",
    },
    2: {
      step: 2,
      title: scenario.stepLabels[2].title,
      outcome: "pending",
      cryptoReason: "Awaiting 802.11 management frame injection.",
      timestamp: "--:--:--",
    },
    3: {
      step: 3,
      title: scenario.stepLabels[3].title,
      outcome: "pending",
      cryptoReason: "Rogue AP radio is currently offline.",
      timestamp: "--:--:--",
    },
    4: {
      step: 4,
      title: scenario.stepLabels[4].title,
      outcome: "pending",
      cryptoReason: "Captive portal & DNS responder inactive.",
      timestamp: "--:--:--",
    },
    5: {
      step: 5,
      title: scenario.stepLabels[5].title,
      outcome: "pending",
      cryptoReason: "Impact assessment pending kill-chain execution.",
      timestamp: "--:--:--",
    },
  };
}

export function createInitialSimulationState(
  scenarioId: ScenarioId = "airport-evil-twin",
  defenses: DefenseConfig = {
    pmf: false,
    wpa3: false,
    hsts: false,
    wireguard: false,
    dnssec: false,
  },
  sessionId = "SIM-80211-INIT"
): SimulationState {
  const scenario = SCENARIOS[scenarioId];
  const initialPackets: CapturedPacket[] = [
    createPacket(1, {
      protocol: "802.11 Beacon",
      category: "802.11 MGMT",
      colorType: "beacon",
      source: scenario.legitBssid,
      destination: "ff:ff:ff:ff:ff:ff",
      fromNode: "legit_ap",
      toNode: "victim",
      info: `SSID=${scenario.ssid}, Ch=${scenario.channel}, BI=100TU, Sec=${scenario.securityMode}`,
      rssiDbm: scenario.legitRssi,
      channel: scenario.channel,
      frequencyMhz: scenario.frequencyMhz,
      frameControl: "0x8000",
      typeSubtype: "Management / Beacon (0x08)",
      dsStatus: "Not leaving DS / Not to DS (0x00)",
      protectedFrame: false,
      bssid: scenario.legitBssid,
      srcMac: scenario.legitBssid,
      dstMac: "ff:ff:ff:ff:ff:ff",
      upperLayer: {
        SSID: scenario.ssid,
        "Supported Rates": "6, 9, 12, 18, 24, 36, 48, 54 Mbps",
        "RSN / PMF": defenses.pmf ? "MFPC=1, MFPR=1 (802.11w Required)" : "MFPC=0, MFPR=0",
        AKM: defenses.wpa3 ? "00-0F-AC:8 (SAE)" : "00-0F-AC:2 (PSK/Open)",
      },
      asciiSeed: `BEACON ${scenario.ssid} CH${scenario.channel}`,
      length: 196,
    }),
  ];

  if (defenses.wireguard) {
    initialPackets.push(
      createPacket(2, {
        protocol: "WireGuard",
        category: "TLS/VPN",
        colorType: "vpn",
        source: scenario.victimIp,
        destination: "198.51.100.254:51820",
        fromNode: "victim",
        toNode: "gateway",
        info: "Type=4 (Transport Data), Receiver=0x7a9e11c4, ChaCha20-Poly1305 Encrypted",
        rssiDbm: scenario.legitRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8841",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "To DS (0x01)",
        protectedFrame: true,
        bssid: scenario.legitBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.legitBssid,
        upperLayer: {
          "L4 Protocol": "UDP Src=51820 -> Dst=51820",
          "WireGuard Msg": "Transport Data (Type 0x04)",
          "Cipher Suite": "ChaCha20-Poly1305 + BLAKE2s",
          "Inner Payload": "<ENCRYPTED_CIPHERTEXT>",
        },
        asciiSeed: "WG_TYPE4_CHACHA20_POLY1305_TUNNEL",
        length: 148,
      })
    );
  }

  return {
    sessionId,
    scenarioId,
    defenses: { ...defenses },
    currentStep: 0,
    isAutoRunning: false,
    victimState: defenses.wireguard ? "VPN_PROTECTED" : "CONNECTED_LEGIT",
    legitApActive: true,
    rogueApActive: false,
    rogueSniffingActive: false,
    victimRssiLegit: scenario.legitRssi,
    victimRssiRogue: -95,
    deauthAttempts: 0,
    deauthRejectedCount: 0,
    stepRecords: createInitialStepRecords(scenario),
    packets: initialPackets,
    harvestedArtifact: null,
    portalSubmitted: false,
    logs: [
      `[INIT] Simulation ready: ${scenario.name} | Victim=${scenario.victimName} (${scenario.victimMac})`,
      `[DEFENSE] PMF=${defenses.pmf ? "ON" : "OFF"} | WPA3-SAE=${defenses.wpa3 ? "ON" : "OFF"} | HSTS=${defenses.hsts ? "ON" : "OFF"} | WireGuard=${defenses.wireguard ? "ON" : "OFF"} | DNSSEC=${defenses.dnssec ? "ON" : "OFF"}`,
    ],
  };
}

export function executeKillChainStep(
  prevState: SimulationState,
  targetStep: KillChainStepNumber,
  customCreds?: { username: string; secret: string }
): SimulationState {
  const scenario = SCENARIOS[prevState.scenarioId];
  const d = prevState.defenses;
  let nextNo = prevState.packets.length + 1;
  const newPackets: CapturedPacket[] = [];
  const newLogs: string[] = [];
  const stepRecords = { ...prevState.stepRecords };

  let victimState = prevState.victimState;
  let rogueApActive = prevState.rogueApActive;
  let rogueSniffingActive = prevState.rogueSniffingActive;
  let victimRssiRogue = prevState.victimRssiRogue;
  let deauthAttempts = prevState.deauthAttempts;
  let deauthRejectedCount = prevState.deauthRejectedCount;
  let harvestedArtifact = prevState.harvestedArtifact;
  let portalSubmitted = prevState.portalSubmitted;

  const pushPkt = (p: Omit<Parameters<typeof createPacket>[1], never>) => {
    const pkt = createPacket(nextNo, p);
    nextNo += 1;
    newPackets.push(pkt);
    return pkt;
  };

  const nowTs = formatSimTime(nextNo + 4);

  if (targetStep === 1) {
    rogueSniffingActive = true;
    pushPkt({
      protocol: "802.11 Beacon",
      category: "802.11 MGMT",
      colorType: "beacon",
      source: scenario.legitBssid,
      destination: "ff:ff:ff:ff:ff:ff",
      fromNode: "legit_ap",
      toNode: "rogue_ap",
      info: `[SNIFFED] Target AP SSID=${scenario.ssid}, Ch=${scenario.channel}, RSSI=${scenario.legitRssi} dBm`,
      rssiDbm: scenario.legitRssi,
      channel: scenario.channel,
      frequencyMhz: scenario.frequencyMhz,
      frameControl: "0x8000",
      typeSubtype: "Management / Beacon (0x08)",
      dsStatus: "IBSS/Broadcast (0x00)",
      protectedFrame: false,
      bssid: scenario.legitBssid,
      srcMac: scenario.legitBssid,
      dstMac: "ff:ff:ff:ff:ff:ff",
      upperLayer: {
        SSID: scenario.ssid,
        Channel: `${scenario.channel} (${scenario.frequencyMhz} MHz)`,
        Security: d.wpa3 ? "WPA3-SAE (AKM 00-0F-AC:8)" : scenario.securityMode,
        "PMF Capability": d.pmf || d.wpa3 ? "Required (MFPR=1, MFPC=1)" : "Disabled (MFPR=0)",
      },
      asciiSeed: `RECON_BEACON_${scenario.ssid}`,
      length: 212,
    });

    pushPkt({
      protocol: "802.11 Probe Req",
      category: "802.11 MGMT",
      colorType: "probe",
      source: scenario.victimMac,
      destination: scenario.legitBssid,
      fromNode: "victim",
      toNode: "legit_ap",
      info: `Directed Probe Request for ${scenario.ssid} (PNL leak detected)`,
      rssiDbm: -61,
      channel: scenario.channel,
      frequencyMhz: scenario.frequencyMhz,
      frameControl: "0x4000",
      typeSubtype: "Management / Probe Request (0x04)",
      dsStatus: "Not DS (0x00)",
      protectedFrame: false,
      bssid: scenario.legitBssid,
      srcMac: scenario.victimMac,
      dstMac: scenario.legitBssid,
      upperLayer: {
        "Target SSID": scenario.ssid,
        "Client Device": scenario.victimName,
        "HT Capabilities": "802.11ax / VHT80",
      },
      asciiSeed: `PROBE_REQ_${scenario.victimName}`,
      length: 118,
    });

    stepRecords[1] = {
      step: 1,
      title: scenario.stepLabels[1].title,
      outcome: "succeeded",
      cryptoReason: `Passive RF sniffing cannot be prevented by encryption; attacker enumerated SSID ${scenario.ssid}, BSSID ${scenario.legitBssid}, and client ${scenario.victimMac}.`,
      timestamp: nowTs,
    };
    newLogs.push(`[STEP 1] Recon complete: Locked target SSID=${scenario.ssid} BSSID=${scenario.legitBssid} Ch=${scenario.channel}.`);
  }

  if (targetStep === 2) {
    deauthAttempts += 3;
    const pmfBlocks = d.pmf;

    if (pmfBlocks) {
      deauthRejectedCount += 3;
      victimState = d.wireguard ? "VPN_PROTECTED" : "PMF_PROTECTED";

      pushPkt({
        protocol: "802.11 Deauth",
        category: "802.11 MGMT",
        colorType: "blocked",
        source: scenario.legitBssid,
        destination: scenario.victimMac,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `[PMF_REJECTED] Unauthenticated Deauth (Reason Code 7) dropped — Missing 802.11w BIP/MMIE MIC`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0xc000",
        typeSubtype: "Management / Deauthentication (0x0C)",
        dsStatus: "Spoofed From AP (0x00)",
        protectedFrame: false,
        bssid: scenario.legitBssid,
        srcMac: scenario.legitBssid,
        dstMac: scenario.victimMac,
        blocked: true,
        upperLayer: {
          "Reason Code": "7 (Class 3 frame received from nonassociated STA)",
          "802.11w Status": "[PMF_REJECTED] Invalid or absent MMIE / IGTK MIC",
          "SA Query": "Triggered — Victim verified Legit AP alive",
        },
        asciiSeed: `PMF_REJECTED_DEAUTH_RC7`,
        length: 58,
      });

      stepRecords[2] = {
        step: 2,
        title: scenario.stepLabels[2].title,
        outcome: "blocked",
        defenseTriggered: ["pmf"],
        cryptoReason:
          "Blocked [PMF_REJECTED]: 802.11w Protected Management Frames require a valid AES-128-CMAC MIC (IGTK). Spoofed Reason Code 7 deauth frames are cryptographically discarded by iQOO-12-Client.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 2] [PMF_REJECTED] Spoofed 802.11 Deauth (Reason Code 7) dropped by 802.11w PMF!`);
    } else {
      victimState = "DEAUTH_DISCONNECTED";

      pushPkt({
        protocol: "802.11 Deauth",
        category: "802.11 MGMT",
        colorType: "deauth",
        source: scenario.legitBssid,
        destination: scenario.victimMac,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `Spoofed Deauthentication, Reason code: 7 (Class 3 frame from nonassociated STA)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0xc000",
        typeSubtype: "Management / Deauthentication (0x0C)",
        dsStatus: "Spoofed From AP (0x00)",
        protectedFrame: false,
        bssid: scenario.legitBssid,
        srcMac: scenario.legitBssid,
        dstMac: scenario.victimMac,
        upperLayer: {
          "Reason Code": "0x0007 (Class 3 frame received from nonassociated STA)",
          "802.11w PMF": "DISABLED — Unauthenticated management frame accepted",
          "Burst Count": "32 frames @ 2ms interval",
        },
        asciiSeed: `DEAUTH_SPOOF_RC7_${scenario.victimMac}`,
        length: 58,
      });

      pushPkt({
        protocol: "802.11 Disassoc",
        category: "802.11 MGMT",
        colorType: "deauth",
        source: scenario.victimMac,
        destination: scenario.legitBssid,
        fromNode: "victim",
        toNode: "legit_ap",
        info: `Client ${scenario.victimName} dropped association — Initiating Wi-Fi scan`,
        rssiDbm: -63,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0xa000",
        typeSubtype: "Management / Disassociation (0x0A)",
        dsStatus: "To DS (0x01)",
        protectedFrame: false,
        bssid: scenario.legitBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.legitBssid,
        upperLayer: {
          "Client State": "DISCONNECTED -> SCANNING",
          "Reason Code": "0x0008 (Disassociated because sending STA left BSS)",
        },
        asciiSeed: `DISASSOC_${scenario.victimName}`,
        length: 56,
      });

      stepRecords[2] = {
        step: 2,
        title: scenario.stepLabels[2].title,
        outcome: "succeeded",
        cryptoReason:
          "Legitimate BSS lacks 802.11w PMF; unauthenticated Reason Code 7 Deauth frames forced victim disconnection.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 2] Deauth flood succeeded: ${scenario.victimName} knocked off ${scenario.legitBssid}.`);
    }
  }

  if (targetStep === 3) {
    rogueApActive = true;
    victimRssiRogue = scenario.rogueRssi;

    pushPkt({
      protocol: "802.11 Beacon",
      category: "802.11 MGMT",
      colorType: "deauth",
      source: scenario.rogueBssid,
      destination: "ff:ff:ff:ff:ff:ff",
      fromNode: "rogue_ap",
      toNode: "victim",
      info: `[EVIL TWIN] Cloned SSID=${scenario.ssid}, Ch=${scenario.channel}, Stronger RSSI=${scenario.rogueRssi} dBm`,
      rssiDbm: scenario.rogueRssi,
      channel: scenario.channel,
      frequencyMhz: scenario.frequencyMhz,
      frameControl: "0x8000",
      typeSubtype: "Management / Beacon (0x08)",
      dsStatus: "Rogue AP Broadcast (0x00)",
      protectedFrame: false,
      bssid: scenario.rogueBssid,
      srcMac: scenario.rogueBssid,
      dstMac: "ff:ff:ff:ff:ff:ff",
      upperLayer: {
        "Cloned SSID": scenario.ssid,
        "Rogue BSSID": scenario.rogueBssid,
        "Signal Delta": `+${Math.abs(scenario.legitRssi) - Math.abs(scenario.rogueRssi)} dBm stronger than Legit AP`,
      },
      asciiSeed: `ROGUE_BEACON_${scenario.ssid}_${scenario.rogueBssid}`,
      length: 204,
    });

    const saeBlocks = d.wpa3;
    const pmfBlocksRoam = d.pmf && prevState.stepRecords[2].outcome === "blocked";

    if (saeBlocks) {
      victimState = d.wireguard ? "VPN_PROTECTED" : "SAE_REJECTED";
      pushPkt({
        protocol: "802.11 Auth (SAE)",
        category: "802.11 MGMT",
        colorType: "blocked",
        source: scenario.victimMac,
        destination: scenario.rogueBssid,
        fromNode: "victim",
        toNode: "rogue_ap",
        info: `[SAE_AUTH_FAILED] WPA3 Dragonfly Commit/Confirm mismatch — Rogue AP lacks PSK proof`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0xb040",
        typeSubtype: "Management / Authentication (0x0B)",
        dsStatus: "SAE Ephemeral ECC (0x00)",
        protectedFrame: true,
        bssid: scenario.rogueBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.rogueBssid,
        blocked: true,
        upperLayer: {
          "Auth Algorithm": "3 (Simultaneous Authentication of Equals - SAE)",
          "ECC Group": "19 (NIST P-256 / 256-bit Random ECP)",
          "Downgrade Defense": "WPA3 transition downgrade blocked; Rogue Confirm hash invalid",
        },
        asciiSeed: `SAE_DRAGONFLY_REJECT_${scenario.rogueBssid}`,
        length: 142,
      });

      stepRecords[3] = {
        step: 3,
        title: scenario.stepLabels[3].title,
        outcome: "blocked",
        defenseTriggered: ["wpa3"],
        cryptoReason:
          "Blocked [SAE_AUTH_FAILED]: WPA3-SAE Dragonfly mutual zero-knowledge handshake requires live possession of the secret key, preventing Evil Twin impersonation, downgrade, and offline PMKID/4-way cracking.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 3] [SAE_AUTH_FAILED] WPA3-SAE Dragonfly rejected rogue Evil Twin AP ${scenario.rogueBssid}.`);
    } else if (pmfBlocksRoam) {
      victimState = d.wireguard ? "VPN_PROTECTED" : "PMF_PROTECTED";
      stepRecords[3] = {
        step: 3,
        title: scenario.stepLabels[3].title,
        outcome: "mitigated",
        defenseTriggered: ["pmf"],
        cryptoReason:
          "Mitigated: Rogue Evil Twin AP is broadcasting at -31 dBm, but because 802.11w PMF blocked the Step 2 Deauth, the victim stayed anchored to the legitimate AP.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 3] Rogue AP online at ${scenario.rogueRssi} dBm, but victim remained locked on Legit AP due to PMF.`);
    } else {
      victimState = d.wireguard ? "VPN_PROTECTED" : "CONNECTED_ROGUE";

      pushPkt({
        protocol: "802.11 Assoc",
        category: "802.11 MGMT",
        colorType: "probe",
        source: scenario.victimMac,
        destination: scenario.rogueBssid,
        fromNode: "victim",
        toNode: "rogue_ap",
        info: `Association Request -> Rogue AP ${scenario.rogueBssid} (RSSI ${scenario.rogueRssi} dBm won roaming)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x0000",
        typeSubtype: "Management / Association Request (0x00)",
        dsStatus: "To Rogue BSS (0x00)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.rogueBssid,
        upperLayer: {
          "Assoc Target": `${scenario.ssid} (${scenario.rogueBssid})`,
          "DHCP Offer": `IP=${scenario.victimIp}, GW=${scenario.rogueGatewayIp}, DNS=${scenario.rogueGatewayIp}`,
          ...(prevState.scenarioId === "corporate-wpa2-downgrade"
            ? { "EAPOL-Key M1/M2": "Captured WPA2-PSK MIC (Crackable offline via hashcat -m 22000)" }
            : {}),
        },
        asciiSeed: `ASSOC_EVIL_TWIN_${scenario.rogueBssid}`,
        length: 168,
      });

      stepRecords[3] = {
        step: 3,
        title: scenario.stepLabels[3].title,
        outcome: "succeeded",
        cryptoReason:
          prevState.scenarioId === "corporate-wpa2-downgrade"
            ? `Victim associated to rogue ${scenario.rogueBssid} (-29 dBm) and leaked WPA2 EAPOL 4-way handshake / PMKID.`
            : `Victim auto-roamed to Evil Twin ${scenario.rogueBssid} (${scenario.rogueRssi} dBm) and accepted rogue DHCP lease (${scenario.rogueGatewayIp}).`,
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 3] Victim ${scenario.victimName} associated to Evil Twin ${scenario.rogueBssid} (${scenario.rogueRssi} dBm)!`);
    }
  }

  if (targetStep === 4) {
    rogueApActive = true;
    const isBlockedAtLink =
      stepRecords[3].outcome === "blocked" || (d.wpa3 && stepRecords[3].outcome !== "succeeded");

    if (isBlockedAtLink) {
      stepRecords[4] = {
        step: 4,
        title: scenario.stepLabels[4].title,
        outcome: "blocked",
        defenseTriggered: ["wpa3"],
        cryptoReason:
          "Blocked: Victim never associated with the Rogue AP due to WPA3-SAE mutual authentication failure, so Rogue DNS/Captive Portal cannot intercept traffic.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 4] Portal/DNS hijack skipped — Victim has no L2 association with Rogue AP.`);
    } else if (d.wireguard) {
      victimState = "VPN_PROTECTED";
      pushPkt({
        protocol: "WireGuard",
        category: "TLS/VPN",
        colorType: "vpn",
        source: scenario.victimIp,
        destination: "198.51.100.254:51820",
        fromNode: "victim",
        toNode: "gateway",
        info: `[TUNNEL_SEALED] DNS & HTTPS encapsulated in UDP:51820 ChaCha20-Poly1305 — Rogue AP sees opaque ciphertext`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8841",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "Through Rogue AP -> Upstream (0x01)",
        protectedFrame: true,
        bssid: scenario.rogueBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.rogueBssid,
        upperLayer: {
          "Outer UDP": `${scenario.victimIp}:51820 -> 198.51.100.254:51820`,
          "Inner DNS": "10.8.0.1 (Encrypted inside tunnel — immune to rogue DHCP DNS)",
          "Rogue Visibility": "0 bytes plaintext; authentication tag rejects spoofed injection",
        },
        asciiSeed: `WG_BYPASS_ROGUE_PORTAL`,
        length: 184,
      });

      stepRecords[4] = {
        step: 4,
        title: scenario.stepLabels[4].title,
        outcome: "mitigated",
        defenseTriggered: ["wireguard"],
        cryptoReason:
          "Mitigated by WireGuard VPN: Even on a rogue AP, all DNS queries and HTTP/TLS traffic travel inside an authenticated ChaCha20-Poly1305 UDP:51820 tunnel, bypassing rogue DNS & captive portal injection.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 4] WireGuard tunnel kept DNS & HTTP encrypted inside ChaCha20-Poly1305; captive portal bypassed.`);
    } else if (d.dnssec) {
      victimState = "DNSSEC_BLOCKED";
      pushPkt({
        protocol: "DNSSEC",
        category: "DNS/HTTP",
        colorType: "blocked",
        source: scenario.rogueGatewayIp,
        destination: scenario.victimIp,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `[DNSSEC_SERVFAIL] Spoofed A-record ${scenario.targetDomain} -> ${scenario.spoofedTargetIp} failed RRSIG check`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8802",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "From DS (0x02)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.rogueBssid,
        dstMac: scenario.victimMac,
        blocked: true,
        upperLayer: {
          Query: `A ${scenario.targetDomain} (DO=1 DNSSEC OK)`,
          "Spoofed Answer": `${scenario.spoofedTargetIp} (TTL=5)`,
          "RRSIG Status": "INVALID / MISSING — ECDSAP256SHA256 signature verification failed",
          "Resolver Verdict": "RCODE 2 (SERVFAIL) — Connection aborted",
        },
        asciiSeed: `DNSSEC_RRSIG_FAIL_${scenario.targetDomain}`,
        length: 162,
      });

      stepRecords[4] = {
        step: 4,
        title: scenario.stepLabels[4].title,
        outcome: "blocked",
        defenseTriggered: ["dnssec"],
        cryptoReason:
          "Blocked by DNSSEC: The validating stub resolver rejected the Evil Twin's forged DNS response (SERVFAIL) because it lacked a valid ECDSAP256SHA256 RRSIG signature chained to the DNS root Trust Anchor.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 4] [DNSSEC_SERVFAIL] Spoofed DNS A-record for ${scenario.targetDomain} rejected!`);
    } else if (d.hsts) {
      victimState = "TLS_HSTS_BLOCKED";

      pushPkt({
        protocol: "DNS",
        category: "DNS/HTTP",
        colorType: "dns_http",
        source: scenario.rogueGatewayIp,
        destination: scenario.victimIp,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `Spoofed DNS Response: ${scenario.targetDomain} -> ${scenario.spoofedTargetIp} (Rogue Portal IP)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8802",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "From DS (0x02)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.rogueBssid,
        dstMac: scenario.victimMac,
        upperLayer: {
          "DNS Query": `A ${scenario.targetDomain}`,
          "Spoofed IP": scenario.spoofedTargetIp,
          DNSSEC: "Disabled (No RRSIG verification)",
        },
        asciiSeed: `DNS_SPOOF_${scenario.targetDomain}`,
        length: 112,
      });

      pushPkt({
        protocol: "TLSv1.3",
        category: "TLS/VPN",
        colorType: "blocked",
        source: scenario.victimIp,
        destination: scenario.spoofedTargetIp,
        fromNode: "victim",
        toNode: "rogue_ap",
        info: `[HSTS_ABORT] Alert: Bad Certificate (NET::ERR_CERT_AUTHORITY_INVALID) — SSL-Strip blocked`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8801",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "To DS (0x01)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.rogueBssid,
        blocked: true,
        upperLayer: {
          SNI: scenario.targetDomain,
          "Rogue Cert Issuer": `CN=EvilTwin-SelfSigned-CA (Untrusted)`,
          "HSTS Policy": "max-age=31536000; includeSubDomains; preload",
          "Browser Action": "Fatal TLS Alert (48) — Click-through disabled by HSTS",
        },
        asciiSeed: `TLS_HSTS_ERR_CERT_AUTHORITY_INVALID`,
        length: 134,
      });

      stepRecords[4] = {
        step: 4,
        title: scenario.stepLabels[4].title,
        outcome: "blocked",
        defenseTriggered: ["hsts"],
        cryptoReason:
          "Blocked by Strict HTTPS + HSTS Preload: DNS returned the rogue IP, but HSTS prevented HTTP downgrade and the browser hard-aborted on the rogue self-signed certificate (NET::ERR_CERT_AUTHORITY_INVALID).",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 4] [HSTS_ABORT] Chrome hard-blocked spoofed portal (NET::ERR_CERT_AUTHORITY_INVALID).`);
    } else {
      victimState = "PORTAL_INTERCEPT";

      pushPkt({
        protocol: "DNS",
        category: "DNS/HTTP",
        colorType: "dns_http",
        source: scenario.rogueGatewayIp,
        destination: scenario.victimIp,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `DNS Hijack: ${scenario.targetDomain} -> ${scenario.spoofedTargetIp} (TTL 5s)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8802",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "From DS (0x02)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.rogueBssid,
        dstMac: scenario.victimMac,
        upperLayer: {
          "DNS Query": `A ${scenario.targetDomain}`,
          "Hijacked IP": scenario.spoofedTargetIp,
          "Legit IP": scenario.legitTargetIp,
        },
        asciiSeed: `DNS_HIJACK_${scenario.targetDomain}`,
        length: 114,
      });

      pushPkt({
        protocol: "HTTP",
        category: "DNS/HTTP",
        colorType: "dns_http",
        source: scenario.rogueGatewayIp,
        destination: scenario.victimIp,
        fromNode: "rogue_ap",
        toNode: "victim",
        info: `HTTP 302 Found -> http://${scenario.targetDomain}/captive-login (SSL-Stripped Phishing Portal)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8802",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "From DS (0x02)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.rogueBssid,
        dstMac: scenario.victimMac,
        upperLayer: {
          "HTTP Status": "302 Found (Captive Portal Probe Hijack)",
          Location: `http://${scenario.targetDomain}/captive-login`,
          "Transport Security": "NONE (Plaintext HTTP — No HSTS Preload)",
        },
        asciiSeed: `HTTP_302_CAPTIVE_PORTAL_${scenario.portalBrand}`,
        length: 342,
      });

      stepRecords[4] = {
        step: 4,
        title: scenario.stepLabels[4].title,
        outcome: "succeeded",
        cryptoReason:
          "Rogue AP poisoned DNS without DNSSEC and served a downgraded plaintext HTTP captive portal without HSTS protection.",
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 4] Captive portal injected: Victim screen redirected to fake ${scenario.portalBrand} login!`);
    }
  }

  if (targetStep === 5) {
    const activeBlocks: DefenseKey[] = [];
    if (d.pmf && stepRecords[2].outcome === "blocked") activeBlocks.push("pmf");
    if (d.wpa3) activeBlocks.push("wpa3");
    if (d.wireguard) activeBlocks.push("wireguard");
    if (d.dnssec) activeBlocks.push("dnssec");
    if (d.hsts) activeBlocks.push("hsts");

    if (activeBlocks.length > 0) {
      const primary = activeBlocks[0];
      stepRecords[5] = {
        step: 5,
        title: scenario.stepLabels[5].title,
        outcome: "blocked",
        defenseTriggered: activeBlocks,
        cryptoReason: `Credential & session harvest FAILED. Neutralized by ${activeBlocks
          .map((k) => DEFENSE_METADATA[k].shortLabel)
          .join(" + ")} (${DEFENSE_METADATA[primary].cryptoMechanism}).`,
        timestamp: nowTs,
      };
      harvestedArtifact = {
        type: "NONE",
        label: "Zero Plaintext Artifacts Captured",
        targetHost: scenario.targetDomain,
        capturedAt: nowTs,
      };
      newLogs.push(`[STEP 5] Attack neutralized! Defenses active: ${activeBlocks.join(", ").toUpperCase()}.`);
    } else {
      const user = customCreds?.username || scenario.defaultTestUser;
      const secret = customCreds?.secret || scenario.defaultTestSecret;
      const maskedSecret =
        secret.length > 4
          ? `${secret.slice(0, 3)}${"•".repeat(Math.min(8, secret.length - 4))}${secret.slice(-1)}`
          : "••••";

      victimState = "COMPROMISED";
      portalSubmitted = true;

      pushPkt({
        protocol: "HTTP POST",
        category: "DNS/HTTP",
        colorType: "deauth",
        source: scenario.victimIp,
        destination: scenario.spoofedTargetIp,
        fromNode: "victim",
        toNode: "rogue_ap",
        info: `[HARVESTED] POST /captive-login user=${user} secret=${maskedSecret} (Plaintext Exfil)`,
        rssiDbm: scenario.rogueRssi,
        channel: scenario.channel,
        frequencyMhz: scenario.frequencyMhz,
        frameControl: "0x8801",
        typeSubtype: "Data / QoS Data (0x28)",
        dsStatus: "To Rogue AP (0x01)",
        protectedFrame: false,
        bssid: scenario.rogueBssid,
        srcMac: scenario.victimMac,
        dstMac: scenario.rogueBssid,
        upperLayer: {
          "HTTP Method": `POST http://${scenario.targetDomain}/captive-login`,
          "Captured Username": user,
          "Captured Secret": `${maskedSecret} (Simulated Test Payload)`,
          ...(prevState.scenarioId === "coffeeshop-dns-spoof"
            ? { "Session Cookie": "NS_SID=eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.DEMO_HIJACK" }
            : {}),
        },
        asciiSeed: `POST_HARVEST_${user}`,
        length: 418,
      });

      harvestedArtifact = {
        type:
          prevState.scenarioId === "corporate-wpa2-downgrade"
            ? "PMKID_HANDSHAKE"
            : prevState.scenarioId === "coffeeshop-dns-spoof"
              ? "SESSION_COOKIE"
              : "CREDENTIALS",
        label:
          prevState.scenarioId === "corporate-wpa2-downgrade"
            ? "EAPOL 4-Way Handshake + Domain Creds"
            : prevState.scenarioId === "coffeeshop-dns-spoof"
              ? "Session Cookie + Vault Credentials"
              : "Captive Portal SSO Credentials",
        username: user,
        secretPreview: maskedSecret,
        targetHost: scenario.targetDomain,
        capturedAt: nowTs,
      };

      stepRecords[5] = {
        step: 5,
        title: scenario.stepLabels[5].title,
        outcome: "succeeded",
        cryptoReason: `CRITICAL COMPROMISE: Without PMF, WPA3-SAE, DNSSEC, HSTS, or WireGuard VPN, the rogue AP harvested test credentials (${user}) in plaintext.`,
        timestamp: nowTs,
      };
      newLogs.push(`[STEP 5] [COMPROMISED] Harvested test credentials for ${user} over unencrypted rogue portal!`);
    }
  }

  return {
    ...prevState,
    currentStep: Math.max(prevState.currentStep, targetStep),
    victimState,
    rogueApActive,
    rogueSniffingActive,
    victimRssiRogue,
    deauthAttempts,
    deauthRejectedCount,
    stepRecords,
    packets: [...prevState.packets, ...newPackets],
    harvestedArtifact,
    portalSubmitted,
    logs: [...prevState.logs, ...newLogs],
  };
}

export interface AuditScorecard {
  sessionId: string;
  generatedAt: string;
  scenario: {
    id: ScenarioId;
    name: string;
    ssid: string;
    legitBssid: string;
    rogueBssid: string;
  };
  defenses: DefenseConfig;
  overallRisk: "CRITICAL" | "HIGH" | "LOW" | "HARDENED";
  compromised: boolean;
  stagesSucceeded: number;
  stagesBlockedOrMitigated: number;
  totalPacketsCaptured: number;
  deauthAttempts: number;
  deauthRejectedCount: number;
  steps: StepAuditRecord[];
  harvestedArtifact: HarvestedArtifact | null;
  recommendations: string[];
}

export function computeAuditScorecard(
  state: SimulationState,
  generatedAt = "SIM-DETERMINISTIC"
): AuditScorecard {
  const scenario = SCENARIOS[state.scenarioId];
  const steps = ([1, 2, 3, 4, 5] as KillChainStepNumber[]).map((n) => state.stepRecords[n]);
  const stagesSucceeded = steps.filter((s) => s.outcome === "succeeded").length;
  const stagesBlockedOrMitigated = steps.filter(
    (s) => s.outcome === "blocked" || s.outcome === "mitigated"
  ).length;
  const compromised =
    state.victimState === "COMPROMISED" || state.stepRecords[5].outcome === "succeeded";

  const activeDefenseCount = Object.values(state.defenses).filter(Boolean).length;

  let overallRisk: AuditScorecard["overallRisk"] = "HIGH";
  if (compromised) {
    overallRisk = "CRITICAL";
  } else if (activeDefenseCount >= 3 && stagesBlockedOrMitigated >= 1) {
    overallRisk = "HARDENED";
  } else if (stagesBlockedOrMitigated >= 1 || activeDefenseCount >= 1) {
    overallRisk = "LOW";
  }

  const recommendations: string[] = [];
  if (!state.defenses.pmf) {
    recommendations.push("Enable IEEE 802.11w Protected Management Frames (MFPR=1) to cryptographically block unauthenticated Deauth floods.");
  }
  if (!state.defenses.wpa3) {
    recommendations.push("Upgrade BSS authentication from WPA2-PSK/Open to WPA3-SAE (Dragonfly) to defeat offline dictionary cracking and Evil Twin downgrade.");
  }
  if (!state.defenses.hsts) {
    recommendations.push("Enforce Strict HTTPS with HSTS Preload (max-age >= 31536000) so rogue self-signed captive portals trigger fatal browser blocks.");
  }
  if (!state.defenses.dnssec) {
    recommendations.push("Deploy DNSSEC RRSIG validation on endpoint stub resolvers to reject rogue AP DNS cache poisoning.");
  }
  if (!state.defenses.wireguard) {
    recommendations.push("Mandate always-on WireGuard VPN (ChaCha20-Poly1305) for untrusted public/airport Wi-Fi to isolate Layer-3 traffic from rogue gateways.");
  }
  if (recommendations.length === 0) {
    recommendations.push("All layered wireless and transport defenses (PMF, WPA3-SAE, HSTS, DNSSEC, WireGuard) are active. Maintain WIDS/WIPS rogue beacon monitoring.");
  }

  return {
    sessionId: state.sessionId,
    generatedAt,
    scenario: {
      id: scenario.id,
      name: scenario.name,
      ssid: scenario.ssid,
      legitBssid: scenario.legitBssid,
      rogueBssid: scenario.rogueBssid,
    },
    defenses: { ...state.defenses },
    overallRisk,
    compromised,
    stagesSucceeded,
    stagesBlockedOrMitigated,
    totalPacketsCaptured: state.packets.length,
    deauthAttempts: state.deauthAttempts,
    deauthRejectedCount: state.deauthRejectedCount,
    steps,
    harvestedArtifact: state.harvestedArtifact,
    recommendations,
  };
}

export function renderMarkdownAuditReport(scorecard: AuditScorecard): string {
  const defenseRows = (Object.keys(DEFENSE_METADATA) as DefenseKey[])
    .map((key) => {
      const meta = DEFENSE_METADATA[key];
      const enabled = scorecard.defenses[key];
      return `| ${meta.shortLabel} | ${enabled ? "ENABLED" : "DISABLED"} | ${meta.standard} | ${meta.description} |`;
    })
    .join("\n");

  const stepRows = scorecard.steps
    .map(
      (s) =>
        `| Step ${s.step}: ${s.title} | **${s.outcome.toUpperCase()}** | ${s.cryptoReason} |`
    )
    .join("\n");

  const recList = scorecard.recommendations.map((r) => `- ${r}`).join("\n");

  return `# EvilTwin-Sim Wireless Incident & Defense Audit Report

- **Session ID:** \`${scorecard.sessionId}\`
- **Generated At:** ${scorecard.generatedAt}
- **Scenario:** ${scorecard.scenario.name}
- **Target SSID:** \`${scorecard.scenario.ssid}\`
- **Legitimate BSSID:** \`${scorecard.scenario.legitBssid}\`
- **Rogue Evil Twin BSSID:** \`${scorecard.scenario.rogueBssid}\`
- **Overall Risk Posture:** **${scorecard.overallRisk}**
- **Frames Inspected:** ${scorecard.totalPacketsCaptured} (Deauth Attempts: ${scorecard.deauthAttempts}, PMF Rejected: ${scorecard.deauthRejectedCount})

> *Disclaimer: Generated by EvilTwin-Sim, an isolated educational wireless security simulator.*

## 1. Defensive Countermeasure Posture

| Control | Status | Standard | Purpose |
| :--- | :--- | :--- | :--- |
${defenseRows}

## 2. Kill-Chain Execution & Mitigation Scorecard

| Kill-Chain Stage | Outcome | Cryptographic & Protocol Analysis |
| :--- | :--- | :--- |
${stepRows}

## 3. Captured / Exposed Artifacts

${
  scorecard.harvestedArtifact && scorecard.harvestedArtifact.type !== "NONE"
    ? `- **Type:** ${scorecard.harvestedArtifact.type}\n- **Label:** ${scorecard.harvestedArtifact.label}\n- **Target Host:** \`${scorecard.harvestedArtifact.targetHost}\`\n- **Test Identity:** \`${scorecard.harvestedArtifact.username ?? "N/A"}\`\n- **Secret Preview:** \`${scorecard.harvestedArtifact.secretPreview ?? "N/A"}\``
    : "- **Status:** No plaintext credentials or session tokens were compromised during this simulation."
}

## 4. Hardening Recommendations

${recList}
`;
}
