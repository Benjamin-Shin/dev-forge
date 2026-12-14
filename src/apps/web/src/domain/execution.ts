export type Claimable = { id: string; version: number; status: "queued" | "running" | "verifying" | "operatorRequired"; failureCount: number };

export function claimOne(tasks: Claimable[], id: string, version: number): boolean {
  const task = tasks.find((item) => item.id === id);
  if (!task || task.status !== "queued" || task.version !== version) return false;
  task.status = "running";
  task.version += 1;
  return true;
}

export function recordFailure(task: Claimable): void {
  task.failureCount += 1;
  task.status = task.failureCount >= 3 ? "operatorRequired" : "queued";
  if (task.status === "queued") task.version += 1;
}
