import { NextRequest, NextResponse } from "next/server";
import {
  computeAuditScorecard,
  renderMarkdownAuditReport,
  SimulationState,
} from "@/lib/rf-sim-engine";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      format?: "json" | "md";
      state?: SimulationState;
    };

    if (!body?.state || !body.state.scenarioId || !body.state.stepRecords) {
      return NextResponse.json({ error: "Missing simulation state for audit report" }, { status: 400 });
    }

    const scorecard = computeAuditScorecard(body.state, new Date().toISOString());
    const format = body.format === "md" ? "md" : "json";
    const filenameBase = `eviltwin-audit-${scorecard.scenario.id}-${scorecard.sessionId.toLowerCase()}`;

    if (format === "md") {
      const markdown = renderMarkdownAuditReport(scorecard);
      return new NextResponse(markdown, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filenameBase}.md"`,
        },
      });
    }

    return new NextResponse(JSON.stringify(scorecard, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filenameBase}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate wireless audit report" }, { status: 500 });
  }
}
