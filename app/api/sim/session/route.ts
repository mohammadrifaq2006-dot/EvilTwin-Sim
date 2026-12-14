import { NextRequest, NextResponse } from "next/server";
import {
  createInitialSimulationState,
  DEFENSE_METADATA,
  DefenseConfig,
  SCENARIOS,
  ScenarioId,
} from "@/lib/rf-sim-engine";

export async function GET() {
  return NextResponse.json({
    application: "EvilTwin-Sim",
    mode: "stateless-deterministic",
    scenarios: Object.values(SCENARIOS).map((s) => ({
      id: s.id,
      name: s.name,
      ssid: s.ssid,
      channel: s.channel,
      legitBssid: s.legitBssid,
      rogueBssid: s.rogueBssid,
    })),
    defenses: Object.values(DEFENSE_METADATA),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as {
      scenarioId?: ScenarioId;
      defenses?: Partial<DefenseConfig>;
    };

    const scenarioId: ScenarioId =
      body.scenarioId && body.scenarioId in SCENARIOS ? body.scenarioId : "airport-evil-twin";

    const defenses: DefenseConfig = {
      pmf: Boolean(body.defenses?.pmf),
      wpa3: Boolean(body.defenses?.wpa3),
      hsts: Boolean(body.defenses?.hsts),
      wireguard: Boolean(body.defenses?.wireguard),
      dnssec: Boolean(body.defenses?.dnssec),
    };

    const sessionId = `SIM-${scenarioId.slice(0, 3).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
    const state = createInitialSimulationState(scenarioId, defenses, sessionId);

    return NextResponse.json({
      sessionId: state.sessionId,
      scenarioId: state.scenarioId,
      defenses: state.defenses,
      initialPacketCount: state.packets.length,
      createdAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Invalid simulation session payload" }, { status: 400 });
  }
}
