export type Verdict = "pass" | "fail" | "unknown" | "notRun";

export function goalComplete(required: { id: string; verdict: Verdict; artifactHash: string }[], currentHash: string): boolean {
  return required.every((item) => item.verdict === "pass" && item.artifactHash === currentHash);
}

export function testNotExecuted(): Verdict {
  return "notRun";
}
