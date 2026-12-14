import { sha256 } from "@/domain/patch";
import type { Transport } from "@/domain/models";

export type ContextPiece = { id: string; localOnly: boolean; text: string };

export type ShrinkKind = "json" | "search" | "log" | "diff" | "file" | "prose";
export type ShrinkSwitch = Record<"json" | "search" | "log" | "diff" | "file", boolean>;
export type RoleCall = "cto" | "core" | "perform" | "verify" | "repair";

export type ContextManifest = {
  workGroupId: string;
  roleId: string;
  profileId: string;
  source: string;
  compressor: string | null;
  estimateBefore: number;
  estimateAfter: number;
  confirmedTokens: number | null;
  excluded: { id: string; reason: string }[];
};

export type ShrinkResult = {
  text: string;
  applied: number;
  storedBody: string | null;
  relativePath: string | null;
  hash: string | null;
  estimateBefore: number;
  estimateAfter: number;
  confirmedTokens: null;
  expires: boolean;
  failed: boolean;
  callStatus: "unchanged";
  prior: string;
};

const SECRET_VALUE = /sk-[A-Za-z0-9_-]{4,}|Bearer\s+[A-Za-z0-9._-]+/g;

/**
 * 종류별 압축 스위치의 초기값이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 통과율 비교 전에 압축을 켜지 않음
 */
export function defaultShrinkSwitch(): ShrinkSwitch {
  return { json: false, search: false, log: false, diff: false, file: false };
}

/**
 * 글자 수 기반 토큰 추정치다. 확정 토큰이 아니다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 매니페스트 추정치와 확정액을 구분
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

/**
 * 통과율이 떨어지거나 재시도가 늘면 그 압축기를 켜지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 절감률만으로 압축을 채택하지 않음
 */
export function compressorDecision(input: {
  baselinePassRate: number;
  nextPassRate: number;
  baselineRetries: number;
  nextRetries: number;
  estimateTokens: number;
  confirmedTokens: number | null;
}): { enabled: boolean; estimateTokens: number; confirmedTokens: number | null } {
  const worse = input.nextPassRate < input.baselinePassRate || input.nextRetries > input.baselineRetries;
  return { enabled: !worse, estimateTokens: input.estimateTokens, confirmedTokens: input.confirmedTokens };
}

/**
 * 선별 결과의 추정치와 확정 토큰을 나란히 남긴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 추정 토큰을 확정액 자리에 넣지 않음
 */
export function contextManifest(input: Omit<ContextManifest, "confirmedTokens"> & { confirmedTokens: number | null }): ContextManifest {
  return { ...input, confirmedTokens: input.confirmedTokens };
}

/**
 * 역할의 최신 도구 결과만 구조적으로 줄인다. 실패해도 호출 상태는 유지한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 공식 CLI와 검증 원문은 축소하지 않음
 */
export function shrinkLatestTool(input: {
  transport: Transport;
  role: RoleCall;
  kind: ShrinkKind;
  enabled: boolean;
  text: string;
  relativePath?: string;
  evidence?: boolean;
  prior: string;
}): ShrinkResult {
  const estimateBefore = estimateTokens(input.text);
  const base: ShrinkResult = {
    text: input.text,
    applied: 0,
    storedBody: null,
    relativePath: input.kind === "file" ? input.relativePath ?? null : null,
    hash: null,
    estimateBefore,
    estimateAfter: estimateBefore,
    confirmedTokens: null,
    expires: false,
    failed: false,
    callStatus: "unchanged",
    prior: input.prior,
  };
  const roleApplies = input.role === "perform" || input.role === "verify" || input.role === "repair";
  if (input.transport === "official-cli" || !roleApplies || !input.enabled || input.evidence || input.kind === "prose" || input.text.length < 240) {
    return base;
  }
  try {
    if (input.kind === "file") {
      const hash = sha256(input.text);
      const text = `${input.relativePath ?? ""}\n${hash}`;
      return { ...base, text, applied: 1, hash, relativePath: input.relativePath ?? null, estimateAfter: estimateTokens(text), storedBody: null };
    }
    const next = shrinkBody(input.kind, input.text);
    if (next === input.text) return base;
    const stored = redactSecrets(input.text);
    return {
      ...base,
      text: next,
      applied: 1,
      storedBody: stored,
      hash: sha256(input.text),
      estimateAfter: estimateTokens(next),
      expires: true,
    };
  } catch {
    return { ...base, failed: true };
  }
}

function redactSecrets(text: string): string {
  return text.replace(SECRET_VALUE, "[secret]");
}

function shrinkBody(kind: ShrinkKind, text: string): string {
  if (kind === "json") return shrinkJson(text);
  if (kind === "search") return text.split("\n").filter((line) => /\S+:\d+/.test(line)).join("\n");
  if (kind === "log") {
    const lines = text.split("\n").filter((line) => line.length > 0);
    const errors = lines.filter((line) => /error|fatal/i.test(line));
    const last = lines[lines.length - 1] ?? "";
    return [...errors, last].filter((line, index, all) => all.indexOf(line) === index).join("\n");
  }
  if (kind === "diff") return text.split("\n").filter((line) => /^(diff |--- |\+\+\+ |@@|[+-])/.test(line)).join("\n");
  return text;
}

function shrinkJson(text: string): string {
  const parsed: unknown = JSON.parse(text);
  if (!Array.isArray(parsed) || parsed.length < 3) return text;
  const errors = parsed.filter((row) => {
    if (!row || typeof row !== "object") return false;
    const record = row as Record<string, unknown>;
    return "error" in record || record.level === "error" || record.status === "error";
  });
  const omitted = parsed.slice(1, -1);
  return JSON.stringify({ count: parsed.length, errors, first: parsed[0], last: parsed[parsed.length - 1], omittedHash: sha256(JSON.stringify(omitted)) });
}

export function selectContext(pieces: ContextPiece[], allowExternal: boolean): { kept: string[]; excluded: { id: string; reason: string }[]; externalTransfers: number } {
  const kept: string[] = [];
  const excluded: { id: string; reason: string }[] = [];
  let externalTransfers = 0;
  for (const piece of pieces) {
    if (piece.localOnly && !allowExternal) {
      excluded.push({ id: piece.id, reason: "local-only" });
      continue;
    }
    kept.push(piece.id);
    if (!piece.localOnly && allowExternal) externalTransfers += 1;
  }
  if (pieces.some((p) => p.localOnly) && !allowExternal) externalTransfers = 0;
  return { kept, excluded, externalTransfers };
}
