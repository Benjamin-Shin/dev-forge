export function recoverPrepared(input: {
  phase: "prepared" | "committed" | "unknown";
  actualHash: string | null;
  expectedHash: string | null;
  writesSoFar: number;
}): { action: "skip" | "verify" | "operator"; writes: number } {
  if (input.phase === "committed") return { action: "skip", writes: input.writesSoFar };
  if (input.phase === "prepared" && input.actualHash && input.actualHash === input.expectedHash) {
    return { action: "verify", writes: input.writesSoFar };
  }
  return { action: "operator", writes: input.writesSoFar };
}

export function leaseExpiryRestarts(): boolean {
  return false;
}
