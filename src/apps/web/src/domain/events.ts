export type ExecEvent = {
  eventId: string;
  workGroupId: string;
  seq: number;
  type: string;
  costDelta: number;
};

export function eventsAfter(events: ExecEvent[], workGroupId: string, afterSeq: number): ExecEvent[] {
  const seen = new Set<string>();
  const out: ExecEvent[] = [];
  for (const event of events) {
    if (event.workGroupId !== workGroupId || event.seq <= afterSeq) continue;
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);
    out.push(event);
  }
  return out;
}

export function costOf(events: ExecEvent[]): number {
  const seen = new Set<string>();
  let total = 0;
  for (const event of events) {
    if (seen.has(event.eventId)) continue;
    seen.add(event.eventId);
    total += event.costDelta;
  }
  return total;
}
