# EvilTwin-Sim — Interactive Wi-Fi Phishing & Packet Visualizer

**EvilTwin-Sim** is a safe, browser-based **Wireless Attack & Defense Simulator** built with Next.js App Router, React 19, TypeScript, Tailwind CSS, and an HTML5 Canvas + Web Audio telemetry engine. It visually demonstrates how an **Evil Twin Wi-Fi Access Point**, **802.11 Deauthentication Flood**, **DNS Spoofing**, and **Captive Portal Phishing** compromise devices on untrusted Wi-Fi—paired with real-time **Defensive Countermeasure Toggles** showing the exact cryptographic reason each attack fails when properly defended.

> **Educational Sandbox Disclaimer:** EvilTwin-Sim runs 100% deterministically in your browser and local Next.js runtime. No real wireless NICs, monitor mode injection, or live network traffic is touched.

---

## Core Architecture & Features

1. **Triple-Pane Cyber-Wireless Command Workspace (`/`)**
   - **Pane 1 (Left) — Red-Team Attack Kill-Chain Controller:** Step-by-step execution (`Recon & Beacon Sniff`, `Broadcast Deauth Frames`, `Spin Up Rogue Evil Twin AP`, `Trigger Captive Portal & DNS Hijack`, `Harvest Credentials / Analyze Impact`), plus an **Auto-Run Kill Chain** mode and live **Audit Scorecard**.
   - **Pane 2 (Center) — Live Animated RF & Packet Topology Visualizer + Simulated Victim Device (`iQOO-12-Client`):** Real-time HTML5 Canvas RF signal rings, flying color-coded packets (`Beacon`, `Deauth Flood`, `Probe Request`, `DHCP/DNS Spoof`, `TLS Handshake`, `Encrypted VPN Tunnel`), and an interactive embedded smartphone viewport.
   - **Pane 3 (Right) — Live Wireshark-Style 802.11 Packet Sniffer:** Filterable frame table (`ALL`, `802.11 MGMT`, `DNS/HTTP`, `TLS/VPN`) with a Layer 1/2/3 **Frame & Hex Inspector** (`Radiotap RSSI`, `802.11 Frame Control`, `BSSID`, decoded payload, and raw Hex + ASCII dump).

2. **Three Realistic Attack Scenarios**
   - **Scenario 1:** *Airport Free Wi-Fi Evil Twin* (`Nexus_Airport_Free`, Ch 6) — Captive portal SSO credential harvest.
   - **Scenario 2:** *Corporate WPA2-PSK Deauth + Rogue AP* (`CorpNet-Internal-5G`, Ch 36) — EAPOL 4-way handshake capture, downgrade, and fake IT portal.
   - **Scenario 3:** *Coffee Shop DNS Spoof + HTTP Downgrade* (`RoastAndBean_Guest`, Ch 1) — Malicious DHCP/DNS poisoning and SSL-strip session hijack.

3. **Five Live Cryptographic Countermeasures**
   - **802.11w Protected Management Frames (PMF)**
   - **WPA3-SAE (Simultaneous Authentication of Equals)**
   - **Strict HTTPS + HSTS Preload**
   - **WireGuard VPN Tunnel (ChaCha20-Poly1305)**
   - **DNSSEC (RRSIG Validation)**

4. **Forensic Post-Mortem & Export**
   - Next.js Route Handlers (`/api/sim/session`, `/api/sim/report`) plus deterministic client fallback for one-click **JSON** and **Markdown (`.md`)** Wireless Audit Report downloads.

---

## Wireless Attack & Defense Mechanics

### 1. 802.11 Management Frames & Deauthentication Floods
In legacy IEEE 802.11 (without 802.11w), **Management Frames**—including Beacons, Probe Requests, Disassociations, and **Deauthentication (`0x0C`)** frames—are transmitted unencrypted and unauthenticated. An attacker in radio range can spoof the legitimate AP's `BSSID` and transmit `Reason Code 7` deauth frames to force a victim off the trusted network.

- **Countermeasure (`802.11w PMF`):** Appends a **Management MIC Information Element (MMIE)** computed with the **Integrity Group Temporal Key (IGTK)** using `AES-128-CMAC` (BIP). Unauthenticated broadcast or unicast deauth frames fail verification and are dropped (`[PMF_REJECTED]`).

### 2. WPA2-PSK vs. WPA3-SAE (Dragonfly)
WPA2-PSK derives session keys from a 4-way EAPOL handshake where an attacker capturing `M1/M2` or `PMKID` can perform offline dictionary attacks (`hashcat -m 22000`), and can stand up an Evil Twin soliciting fallback or captive portal entry.

- **Countermeasure (`WPA3-SAE`):** Replaces the static PSK exchange with **Simultaneous Authentication of Equals (Dragonfly)**—a zero-knowledge Ephemeral Elliptic-Curve Diffie-Hellman (`NIST P-256`) handshake. Each authentication uses fresh ephemeral secrets, eliminating offline dictionary attacks and blocking Evil Twin impersonation (`[SAE_AUTH_FAILED]`).

### 3. DNS Spoofing, SSL-Strip & Strict HTTPS / HSTS
Once a victim associates with an Evil Twin AP, the attacker acts as the DHCP/DNS gateway, returning rogue A-records (`DNS Hijack`) and stripping `https://` links down to plaintext `http://` captive portals.

- **Countermeasure (`DNSSEC`):** Validates `RRSIG` cryptographic signatures (`ECDSAP256SHA256`) chained to the DNS root Trust Anchor, rejecting forged rogue DNS replies with `SERVFAIL`.
- **Countermeasure (`Strict HTTPS + HSTS Preload`):** Prevents HTTP downgrade and instructs browsers to hard-abort on untrusted self-signed certificates (`NET::ERR_CERT_AUTHORITY_INVALID`) with click-through disabled.
- **Countermeasure (`WireGuard VPN`):** Encapsulates all Layer-3 IP packets (including DNS queries) inside authenticated `ChaCha20-Poly1305` `UDP:51820` datagrams. Even while connected to a rogue AP at Layer 2, the attacker sees only opaque ciphertext.

---

## Attack & Defense Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    participant V as Victim (iQOO-12-Client)
    participant L as Legit AP (AA:14:9B:02:88:1C)
    participant R as Rogue Evil Twin (DE:AD:BE:EF:42:09)
    participant G as Upstream Gateway

    L->>V: 802.11 Beacon (SSID=Nexus_Airport_Free, -64 dBm)
    R-->>L: Step 1: Passive Beacon Sniff (Channel 6)
    R->>V: Step 2: Spoofed 802.11 Deauth (Reason Code 7)
    alt 802.11w PMF Enabled
        V-->>R: [PMF_REJECTED] Invalid BIP/MMIE MIC — Stay on Legit AP
    else PMF Disabled
        V--xL: Disassociated — Scanning strongest SSID
        R->>V: Step 3: Rogue Beacon (-31 dBm Dominant Signal)
        alt WPA3-SAE Enabled
            V-->>R: [SAE_AUTH_FAILED] Dragonfly ECC mismatch
        else Open / WPA2-PSK
            V->>R: Auto-Roam & Associate to Rogue AP
            R->>V: Step 4: Hijacked DNS + HTTP 302 Captive Portal
            alt WireGuard VPN Active
                V->>G: ChaCha20-Poly1305 UDP:51820 (Bypass Rogue Portal)
            else DNSSEC Active
                V-->>R: [DNSSEC_SERVFAIL] Invalid RRSIG Signature
            else Strict HTTPS + HSTS Active
                V-->>R: [HSTS_ABORT] NET::ERR_CERT_AUTHORITY_INVALID
            else Unprotected
                V->>R: Step 5: POST /captive-login (Test Credentials Exfiltrated)
            end
        end
    end
```

---

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production Build Verification

```bash
npm run build
npm run start
```

## Deployment (Vercel / GitHub Pages)

- **Vercel:** Connect the repository directly in Vercel; Next.js App Router and Route Handlers (`/api/sim/session`, `/api/sim/report`) deploy zero-config without any external database or environment variables.
- **Static / GitHub Pages:** All simulation state and JSON/Markdown report generation also run 100% deterministically in the browser if API routes are unavailable.
