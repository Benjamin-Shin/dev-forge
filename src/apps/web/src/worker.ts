import { claimOne, type Claimable } from "@/domain/execution";

const tasks: Claimable[] = [];

export function enqueue(task: Claimable): void {
  tasks.push(task);
}

export function runOnce(id: string, version: number): boolean {
  return claimOne(tasks, id, version);
}

async function main(): Promise<void> {
  process.stdout.write("devforge worker ready\n");
  const timer = setInterval(() => {
    process.stdout.write("heartbeat\n");
  }, 30_000);
  process.on("SIGINT", () => {
    clearInterval(timer);
    process.exit(0);
  });
}

const entry = process.argv[1] ?? "";
if (entry.endsWith("worker.ts") || entry.endsWith("worker.js")) {
  void main();
}
