import { visibleProjectIds, type OwnedProject } from "@/domain/access";

export type KeptRow = {
  id: string;
  workGroupId: string;
  kind: "decision" | "constraint" | "preference" | "fact";
  body: string;
  active: boolean;
  userEdited: boolean;
};

export type RuleScope = "project" | "account";
export type RuleStatus = "proposed" | "active" | "replaced" | "declined" | "expired";

export type WorkingRule = {
  id: string;
  workGroupId: string;
  scope: RuleScope;
  topicKey: string;
  body: string;
  status: RuleStatus;
  sourceMessageId: string;
  userEdited: boolean;
};

export type MemoryOp = {
  action: "add" | "supersede" | "noop";
  workGroupId: string;
  kind?: KeptRow["kind"];
  body?: string;
  durable?: boolean;
  topicKey?: string;
  scope?: RuleScope;
  sourceMessageId?: string;
};

export type RawMessage = { id: string; workGroupId: string; body: string; compressed: boolean };

const SECRET = /sk-[A-Za-z0-9]|api[_-]?key\s*[:=]|Bearer\s+[A-Za-z0-9]/i;

/**
 * 규칙 본문에 인증값이 있으면 저장을 거절한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 작업 규칙과 기억에 비밀을 넣지 않음
 */
export function ruleBodyRejected(body: string): boolean {
  return SECRET.test(body);
}

/**
 * Core의 add·supersede·noop을 기억 행에 반영한다.
 *
 * @history
 * 2026-12-14 | 지속 선호는 기억에 넣지 않음 | WorkingRule 제안과 활성 기억을 분리
 */
export function applyMemoryOp(rows: KeptRow[], op: MemoryOp): KeptRow[] {
  if (op.durable) return rows;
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

/**
 * 지속 선호를 비활성 제안으로 남긴다. 같은 메시지의 재전송은 제안을 늘리지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 카드 승인 전에 역할 입력에 넣지 않음
 */
export function proposeWorkingRule(rules: WorkingRule[], op: MemoryOp): { rules: WorkingRule[]; created: number } {
  if (op.action === "noop" || !op.durable || !op.body || !op.topicKey || !op.sourceMessageId) return { rules, created: 0 };
  if (op.scope !== "project" && op.scope !== "account") return { rules, created: 0 };
  if (ruleBodyRejected(op.body)) return { rules, created: 0 };
  const scope = op.scope;
  const topicKey = op.topicKey;
  const sourceMessageId = op.sourceMessageId;
  const body = op.body;
  if (rules.some((rule) => rule.workGroupId === op.workGroupId && rule.sourceMessageId === sourceMessageId && rule.topicKey === topicKey)) {
    return { rules, created: 0 };
  }
  const active = rules.find((rule) => rule.workGroupId === op.workGroupId && rule.scope === scope && rule.topicKey === topicKey && rule.status === "active");
  const status: RuleStatus = active?.userEdited ? "declined" : "proposed";
  return {
    rules: [...rules, { id: `r${rules.length + 1}`, workGroupId: op.workGroupId, scope, topicKey, body, status, sourceMessageId, userEdited: false }],
    created: 1,
  };
}

/**
 * 제안 한 건을 승인하거나 거절한다. 같은 주제의 이전 활성 줄은 교체한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 규칙 활성화는 결정 1건이고 모델 예약을 만들지 않음
 */
export function activateWorkingRule(rules: WorkingRule[], id: string, accept: boolean): { rules: WorkingRule[]; decisions: number } {
  const target = rules.find((rule) => rule.id === id && rule.status === "proposed");
  if (!target) return { rules, decisions: 0 };
  if (!accept) {
    return { rules: rules.map((rule) => (rule.id === id ? { ...rule, status: "declined" } : rule)), decisions: 1 };
  }
  return {
    decisions: 1,
    rules: rules.map((rule) => {
      if (rule.id === id) return { ...rule, status: "active" };
      if (rule.workGroupId === target.workGroupId && rule.scope === target.scope && rule.topicKey === target.topicKey && rule.status === "active") {
        return { ...rule, status: "replaced" };
      }
      return rule;
    }),
  };
}

/**
 * 세션이 끝나면 대기 제안을 만료한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 끝난 세션으로 규칙을 활성화하지 않음
 */
export function expireProposedRules(rules: WorkingRule[], sessionOpen: boolean): WorkingRule[] {
  if (sessionOpen) return rules;
  return rules.map((rule) => (rule.status === "proposed" ? { ...rule, status: "expired" } : rule));
}

/**
 * 승인 카드에 보일 규칙 필드다. 토큰 수는 추정치이고 확정액은 비운다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 규칙 카드는 파일 경로와 모델 예약이 없음
 */
export function ruleCardView(rule: WorkingRule): {
  operation: "rule.activate";
  workGroupId: string;
  scope: RuleScope;
  body: string;
  futureRoleInput: true;
  tokenEstimate: number;
  confirmedMicros: null;
  reservationMicros: 0;
  paths: "";
} {
  return {
    operation: "rule.activate",
    workGroupId: rule.workGroupId,
    scope: rule.scope,
    body: rule.body,
    futureRoleInput: true,
    tokenEstimate: Math.ceil(rule.body.length / 4),
    confirmedMicros: null,
    reservationMicros: 0,
    paths: "",
  };
}

/**
 * 프로젝트 범위의 활성 규칙만 폴더 쓰기 대상으로 돌린다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | DESIGN.md와 계정 범위 규칙은 내보내지 않음
 */
export function ruleWritePath(rule: WorkingRule): { ok: true; path: "WORKING_RULES.md" } | { ok: false; reason: string } {
  if (rule.scope !== "project" || rule.status !== "active") return { ok: false, reason: "not-exportable" };
  return { ok: true, path: "WORKING_RULES.md" };
}

/**
 * 폴더 쓰기를 거절해도 활성 규칙은 유지한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 활성화와 파일 내보내기를 분리
 */
export function keepRuleAfterExportDecline(rule: WorkingRule): WorkingRule {
  return rule;
}

/**
 * 이 계정의 프로젝트에 속한 규칙만 남긴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 다른 account.id의 규칙을 숨김
 */
export function rulesForAccount(accountId: string, projects: OwnedProject[], rules: WorkingRule[]): WorkingRule[] {
  const ids = new Set(visibleProjectIds(accountId, projects));
  return rules.filter((rule) => ids.has(rule.workGroupId));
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

/**
 * 역할 입력에 넣을 활성 기억과 승인된 작업 규칙을 고른다.
 *
 * @history
 * 2026-12-14 | 활성 작업 규칙을 접두에 분리 | 제안 상태는 역할 입력에서 제외
 */
export function modelContext(input: {
  workGroupId: string;
  rows: KeptRow[];
  rules?: WorkingRule[];
  summary: string;
  messages: RawMessage[];
}): { memories: string[]; rules: string[]; summary: string; recent: string[] } {
  const memories = input.rows.filter((r) => r.workGroupId === input.workGroupId && r.active).map((r) => r.body);
  const rules = (input.rules ?? []).filter((rule) => rule.workGroupId === input.workGroupId && rule.status === "active").map((rule) => rule.body);
  const recent = input.messages.filter((m) => m.workGroupId === input.workGroupId && !m.compressed).slice(-20).map((m) => m.body);
  return { memories, rules, summary: input.summary, recent };
}

export function markdownFrom(rows: KeptRow[], workGroupId: string): string {
  return rows.filter((r) => r.workGroupId === workGroupId && r.active).map((r) => `- ${r.body}`).join("\n");
}
