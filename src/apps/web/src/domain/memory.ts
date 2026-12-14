export type KeptRow = {
  id: string;
  workGroupId: string;
  kind: "decision" | "constraint" | "preference" | "fact";
  body: string;
  active: boolean;
  userEdited: boolean;
};

export type RawMessage = { id: string; workGroupId: string; body: string; compressed: boolean };

export function applyMemoryOp(
  rows: KeptRow[],
  op: { action: "add" | "supersede" | "noop"; workGroupId: string; kind?: KeptRow["kind"]; body?: string },
): KeptRow[] {
  if (op.action === "noop" || !op.body || !op.kind) return rows;
  const active = rows.find((r) => r.workGroupId === op.workGroupId && r.active && r.body === op.body);
  if (op.action === "add") {
    if (active) return rows;
    return [...rows, { id: `k${rows.length + 1}`, workGroupId: op.workGroupId, kind: op.kind, body: op.body, active: true, userEdited: false }];
  }
  return rows.map((row) => {
    if (row.workGroupId !== op.workGroupId || !row.active) return row;
    if (row.userEdited) return row;
    if (row.kind !== op.kind) return row;
    return { ...row, active: false };
  }).concat({
    id: `k${rows.length + 1}`,
    workGroupId: op.workGroupId,
    kind: op.kind,
    body: op.body,
    active: true,
    userEdited: false,
  });
}

export function compress(messages: RawMessage[], versions: Map<string, number>): { messages: RawMessage[]; version: number; summary: string } {
  const open = messages.filter((m) => !m.compressed);
  if (open.length <= 20) {
    const compressed = messages.filter((m) => m.compressed);
    return { messages, version: versions.get(rangeKey(compressed)) ?? 0, summary: "" };
  }
  const overflow = open.slice(0, open.length - 20);
  const key = rangeKey(overflow);
  const version = versions.get(key) ?? 1;
  versions.set(key, version);
  const summary = overflow.map((m) => m.body).join(" ");
  const next = messages.map((m) => (overflow.some((o) => o.id === m.id) ? { ...m, compressed: true } : m));
  return { messages: next, version, summary };
}

function rangeKey(messages: RawMessage[]): string {
  return messages.map((m) => m.id).join(",");
}

export function modelContext(input: {
  workGroupId: string;
  rows: KeptRow[];
  summary: string;
  messages: RawMessage[];
}): { memories: string[]; summary: string; recent: string[] } {
  const memories = input.rows.filter((r) => r.workGroupId === input.workGroupId && r.active).map((r) => r.body);
  const recent = input.messages.filter((m) => m.workGroupId === input.workGroupId && !m.compressed).slice(-20).map((m) => m.body);
  return { memories, summary: input.summary, recent };
}

export function markdownFrom(rows: KeptRow[], workGroupId: string): string {
  return rows.filter((r) => r.workGroupId === workGroupId && r.active).map((r) => `- ${r.body}`).join("\n");
}
