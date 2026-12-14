import { NextResponse } from "next/server";
import { currentState } from "@/server/current";
import { eventsAfter, type ExecEvent } from "@/domain/events";

const sample: ExecEvent[] = [
  { eventId: "e1", workGroupId: "alpha", seq: 1, type: "plan.created", costDelta: 0 },
];

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const state = await currentState();
  const { id } = await context.params;
  if (!state.user || !state.projects.some((project) => project.id === id)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const after = Number(new URL(request.url).searchParams.get("after") ?? "0");
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      for (const event of eventsAfter(sample, id, after)) {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      }
      controller.close();
    },
  });
  return new NextResponse(stream, { headers: { "content-type": "text/event-stream" } });
}
