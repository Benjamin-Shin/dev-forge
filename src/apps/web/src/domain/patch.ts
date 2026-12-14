import { createHash } from "node:crypto";

export function sha256(bytes: Buffer | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export function unifiedDiff(path: string, before: string, after: string): string {
  return [`--- ${path}`, `+++ ${path}`, `-${before}`, `+${after}`].join("\n");
}

export function reviewChange(input: {
  baseHash: string | null;
  currentHash: string | null;
  nextBytes: string | null;
  currentBytes: string;
}): { status: "ok" | "conflict"; kept: string; resultHash: string | null } {
  const current = input.currentHash ?? (input.currentBytes ? sha256(input.currentBytes) : null);
  if (input.baseHash !== current && !(input.baseHash === null && current === null)) {
    return { status: "conflict", kept: input.currentBytes, resultHash: current };
  }
  if (input.nextBytes === null) return { status: "ok", kept: "", resultHash: null };
  return { status: "ok", kept: input.nextBytes, resultHash: sha256(input.nextBytes) };
}
