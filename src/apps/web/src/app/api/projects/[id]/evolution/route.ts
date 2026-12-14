import { NextResponse } from "next/server";
import { currentState } from "@/server/current";
import { defaultEvolutionMode, observeDuplicates, releaseFromExperimentApproval } from "@/domain/evolution";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const state = await currentState();
  const { id } = await context.params;
  if (!state.user || !state.projects.some((project) => project.id === id)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  return NextResponse.json({ mode: defaultEvolutionMode(), proposals: [] });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const state = await currentState();
  const { id } = await context.params;
  if (!state.user || !state.projects.some((project) => project.id === id)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const body = (await request.json()) as { action?: string; approvalKind?: "experiment" | "release" };
  if (body.action === "release" && !releaseFromExperimentApproval(body.approvalKind ?? "experiment")) {
    return NextResponse.json({ error: "experiment-approval-cannot-release" }, { status: 409 });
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
    return NextResponse.json({ created: result.created, sourceWrites: result.sourceWrites, externalWrites: result.externalWrites });
  }
  return NextResponse.json({ error: "not-a-decision" }, { status: 400 });
}
