export type PlanStep = {
  key: string;
  roleId: string;
  toolId: string;
  dependsOn: string[];
  outputKind: string;
};

export function acceptDelegate(input: {
  steps: PlanStep[];
  knownRoles: Set<string>;
  allowedTools: Map<string, Set<string>>;
  existingRequestIds: Set<string>;
  requestId: string;
}): { ok: true; tasks: number } | { ok: false; tasks: 0; reason: string } {
  if (input.existingRequestIds.has(input.requestId)) return { ok: false, tasks: 0, reason: "duplicate" };
  const keys = new Set(input.steps.map((s) => s.key));
  if (keys.size !== input.steps.length) return { ok: false, tasks: 0, reason: "duplicate-key" };
  for (const step of input.steps) {
    if (!input.knownRoles.has(step.roleId)) return { ok: false, tasks: 0, reason: "role" };
    const tools = input.allowedTools.get(step.roleId);
    if (!tools?.has(step.toolId)) return { ok: false, tasks: 0, reason: "tool" };
    for (const dep of step.dependsOn) {
      if (!keys.has(dep)) return { ok: false, tasks: 0, reason: "missing" };
    }
  }
  const color = new Map<string, number>();
  const byKey = new Map(input.steps.map((s) => [s.key, s]));
  const visit = (key: string): boolean => {
    const state = color.get(key) ?? 0;
    if (state === 1) return true;
    if (state === 2) return false;
    color.set(key, 1);
    for (const dep of byKey.get(key)?.dependsOn ?? []) {
      if (visit(dep)) return true;
    }
    color.set(key, 2);
    return false;
  };
  for (const step of input.steps) {
    if (visit(step.key)) return { ok: false, tasks: 0, reason: "cycle" };
  }
  return { ok: true, tasks: input.steps.length };
}

export function readyKeys(steps: PlanStep[], done: Set<string>): string[] {
  return steps.filter((s) => s.dependsOn.every((d) => done.has(d)) && !done.has(s.key)).map((s) => s.key);
}
