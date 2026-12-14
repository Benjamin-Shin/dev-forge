export type EvolutionMode = "off" | "observe" | "experiment";

export type Proposal = {
  id: string;
  workGroupId: string;
  baselineHash: string;
  fingerprint: string;
  status: "open" | "closed";
  externalWrites: number;
  sourceWrites: number;
};

export function defaultEvolutionMode(): EvolutionMode {
  return "off";
}

export function chatStartsExperiment(text: string, cardKind: "normal" | "experiment" | "release" | null): boolean {
  if (text.includes("승인")) return false;
  return cardKind === "experiment";
}

export function releaseFromExperimentApproval(approvalKind: "experiment" | "release"): boolean {
  return approvalKind === "release";
}

export function observeDuplicates(input: {
  workGroupId: string;
  baselineHash: string;
  ranges: { file: string; start: number; end: number }[];
  existing: Proposal[];
}): { proposals: Proposal[]; created: number; externalWrites: number; sourceWrites: number } {
  const counts = new Map<string, number>();
  for (const range of input.ranges) {
    const key = `${range.file}:${range.start}-${range.end}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  let created = 0;
  const proposals = [...input.existing];
  for (const [fingerprint, count] of counts) {
    if (count < 2) continue;
    const open = proposals.find(
      (p) => p.workGroupId === input.workGroupId && p.baselineHash === input.baselineHash && p.fingerprint === fingerprint && p.status === "open",
    );
    if (open) continue;
    proposals.push({
      id: `p${proposals.length + 1}`,
      workGroupId: input.workGroupId,
      baselineHash: input.baselineHash,
      fingerprint,
      status: "open",
      externalWrites: 0,
      sourceWrites: 0,
    });
    created += 1;
  }
  return { proposals, created, externalWrites: 0, sourceWrites: 0 };
}

export type Screen = "targetMet" | "fail" | "noGain" | "inconclusive";

export function screenTokens(baseline: number, candidate: number, lostRequired: number): Screen {
  if (baseline <= 0) return "inconclusive";
  if (lostRequired > 0) return "fail";
  const saved = (baseline - candidate) / baseline;
  if (saved >= 0.2) return "targetMet";
  return "noGain";
}

const PROTECTED = ["approval", "identity", "groups", "budget", "sandbox", "evaluator", "benchmark", "audit", "release", "rollback", "evolution"];

export function candidateMayEdit(relativePath: string): boolean {
  return !PROTECTED.some((part) => relativePath.includes(part));
}
