export function recommendedSlots(cpuCount: number, totalMemMb: number): number {
  const cpu = Math.max(1, cpuCount - 1);
  const mem = Math.max(1, Math.floor((totalMemMb - 1024) / 1024));
  return Math.max(1, Math.min(cpu, mem));
}

/**
 * 실행 슬롯 하나를 잡는다.
 *
 * @history
 * 2026-12-14 | 그룹 상한을 프로젝트 병렬 상한으로 변경 | 다중 사용자 그룹을 제거
 */
export function claimSlots(input: {
  mode: "sequential" | "parallel";
  projectCap: number;
  slotBudget: number;
  running: number;
  waitingApproval: number;
}): { running: number; claimed: boolean } {
  const cap = input.mode === "sequential" ? 1 : Math.min(input.projectCap, input.slotBudget);
  if (input.running >= cap) return { running: input.running, claimed: false };
  return { running: input.running + 1, claimed: true };
}

export function approvalDoesNotConsumeSlot(waitingApproval: number, running: number): boolean {
  return waitingApproval > 0 && running === 0;
}
