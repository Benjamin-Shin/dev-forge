import { NextResponse } from "next/server";
import { apiSession, attachSession } from "@/server/current";
import { defaultEvolutionMode, observeDuplicates, releaseFromExperimentApproval } from "@/domain/evolution";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await apiSession(request, false);
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  if (!gate.state.user || !gate.state.projects.some((project) => project.id === id)) {
    return attachSession(NextResponse.json({ error: "forbidden" }, { status: 403 }), request, gate);
  }
  return attachSession(NextResponse.json({ mode: defaultEvolutionMode(), proposals: [] }), request, gate);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const { id } = await context.params;
  if (!gate.state.user || !gate.state.projects.some((project) => project.id === id)) {
    return attachSession(NextResponse.json({ error: "forbidden" }, { status: 403 }), request, gate);
  }
  const body = (await request.json()) as { action?: string; approvalKind?: "experiment" | "release" };
  if (body.action === "release" && !releaseFromExperimentApproval(body.approvalKind ?? "experiment")) {
    return attachSession(NextResponse.json({ error: "experiment-approval-cannot-release" }, { status: 409 }), request, gate);
  }
  if (body.action === "inspect") {
    const result = observeDuplicates({
      workGroupId: id,
      baselineHash: "synthetic",
      ranges: [
        { file: "src/context/deduplicate.ts", start: 1, end: 3 },
        { file: "src/context/deduplicate.ts", start: 1, end: 3 },
      ],
      existing: [],
    });
    return attachSession(NextResponse.json({ created: result.created, sourceWrites: result.sourceWrites, externalWrites: result.externalWrites }), request, gate);
  }
  return attachSession(NextResponse.json({ error: "not-a-decision" }, { status: 400 }), request, gate);
}
