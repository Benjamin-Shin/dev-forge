export function recommendedSlots(cpuCount: number, totalMemMb: number): number {
  const cpu = Math.max(1, cpuCount - 1);
  const mem = Math.max(1, Math.floor((totalMemMb - 1024) / 1024));
  return Math.max(1, Math.min(cpu, mem));
}

export function claimSlots(input: {
  mode: "sequential" | "parallel";
  groupCap: number;
  slotBudget: number;
  running: number;
  waitingApproval: number;
}): { running: number; claimed: boolean } {
  const cap = input.mode === "sequential" ? 1 : Math.min(input.groupCap, input.slotBudget);
  if (input.running >= cap) return { running: input.running, claimed: false };
  return { running: input.running + 1, claimed: true };
}

export function approvalDoesNotConsumeSlot(waitingApproval: number, running: number): boolean {
  return waitingApproval > 0 && running === 0;
}
