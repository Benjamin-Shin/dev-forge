export type ToolEffect = "normal" | "payment" | "delete" | "rule";

export type ToolCard = {
  id: string;
  effect: ToolEffect;
  approved: boolean;
  calls: number;
};

const autoNormal = new Set<string>();

export function resetPolicies(): void {
  autoNormal.clear();
}

export function policyKey(roleId: string, toolId: string, revision: number, path: string): string {
  return `${roleId}|${toolId}|${revision}|${path}`;
}

export function chatApprovalInvokesTool(text: string): boolean {
  return text.trim() === "승인" ? false : false;
}

/**
 * 카드 한 장을 결정한다. rule은 다음 규칙의 자동 승인을 만들지 않는다.
 *
 * @history
 * 2026-12-14 | rule.activate는 자동 승인에서 제외 | 규칙마다 결정 1건
 */
export function decideCard(input: {
  card: ToolCard;
  roleId: string;
  toolId: string;
  revision: number;
  path: string;
  accept: boolean;
}): { calls: number; auto: boolean } {
  if (!input.accept) return { calls: input.card.calls, auto: false };
  if (input.card.approved) return { calls: input.card.calls, auto: false };
  input.card.approved = true;
  input.card.calls += 1;
  if (input.card.effect === "normal") autoNormal.add(policyKey(input.roleId, input.toolId, input.revision, input.path));
  return { calls: input.card.calls, auto: input.card.effect === "normal" };
}

/**
 * 결제·삭제·규칙 활성화는 이전 승인이 있어도 새 카드가 필요하다.
 *
 * @history
 * 2026-12-14 | rule.activate를 매번 수동으로 추가 | 첫 규칙 승인이 다음 규칙을 열지 않음
 */
export function needsFreshCard(effect: ToolEffect, key: string, manual: boolean): boolean {
  if (effect === "payment" || effect === "delete" || effect === "rule") return true;
  if (manual) return true;
  return !autoNormal.has(key);
}

export function setManual(key: string): void {
  autoNormal.delete(key);
}

export function toolCallsAfterFailures(failures: number): number {
  return failures >= 3 ? 0 : 1;
}
