export type ToolEffect = "normal" | "payment" | "delete";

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

export function needsFreshCard(effect: ToolEffect, key: string, manual: boolean): boolean {
  if (effect === "payment" || effect === "delete") return true;
  if (manual) return true;
  return !autoNormal.has(key);
}

export function setManual(key: string): void {
  autoNormal.delete(key);
}

export function toolCallsAfterFailures(failures: number): number {
  return failures >= 3 ? 0 : 1;
}
