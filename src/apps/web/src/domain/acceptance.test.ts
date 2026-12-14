import { describe, expect, it } from "vitest";
import { acceptCallback, operationalLoginAllowed, sampleAdminLoginAllowed } from "@/domain/identity";
import { classificationExpiresApprovals, visibleProjectIds } from "@/domain/access";
import { selectNextCall, validateProfile, type StoredProfile } from "@/domain/models";
import { acceptDelegate, readyKeys } from "@/domain/planner";
import { dollarsToMicros, formatUsage, reserve, settle } from "@/domain/budget";
import { claimSlots, recommendedSlots } from "@/domain/slots";
import { activateWorkingRule, applyMemoryOp, compress, expireProposedRules, keepRuleAfterExportDecline, markdownFrom, modelContext, proposeWorkingRule, ruleCardView, ruleWritePath, rulesForAccount, type RawMessage } from "@/domain/memory";
import { chatApprovalInvokesTool, decideCard, needsFreshCard, resetPolicies, setManual, toolCallsAfterFailures, type ToolCard } from "@/domain/approval";
import { reviewChange, sha256 } from "@/domain/patch";
import { folderChangeExpiresApprovals, resolveInside } from "@/domain/workspace";
import { callAllowed, mcpLinksUnchanged } from "@/domain/mcp";
import { chatStartsExperiment, defaultEvolutionMode, observeDuplicates, releaseFromExperimentApproval, screenTokens } from "@/domain/evolution";
import { costOf, eventsAfter } from "@/domain/events";
import { leaseExpiryRestarts, recoverPrepared } from "@/domain/recovery";
import { compressorDecision, contextManifest, defaultShrinkSwitch, selectContext, shrinkLatestTool } from "@/domain/context";
import { goalComplete, testNotExecuted } from "@/domain/evidence";
import { indexFunctions, lookup } from "@/domain/symbols";
import { claimOne, recordFailure } from "@/domain/execution";
import { coreMayOverwriteDesign, principlesBeforeEdit } from "@/domain/principles";
import os from "node:os";
import path from "node:path";

const cli: StoredProfile = {
  id: "cli",
  provider: "xai",
  modelId: "grok",
  tier: "high",
  transport: "official-cli",
  billingMode: "subscription",
  supportsTools: false,
};
const api: StoredProfile = { ...cli, id: "api", transport: "api", billingMode: "metered", supportsTools: true, envVarName: "XAI_API_KEY" };

describe("DevForge 인수", () => {
  it("위조 콜백과 샘플 관리자를 거부한다", () => {
    const expected = { issuer: "https://id.example", clientId: "devforge" };
    expect(acceptCallback(expected, { issuer: expected.issuer, audience: "other", subject: "a", expiresAt: 10, now: 1 }, "devforge").ok).toBe(false);
    expect(acceptCallback(expected, { issuer: expected.issuer, audience: "devforge", subject: "a", expiresAt: 10, now: 1 }, "portal").ok).toBe(false);
    expect(operationalLoginAllowed({ nodeEnv: "production" })).toBe(false);
    expect(sampleAdminLoginAllowed({ nodeEnv: "production", allowFakeAuth: true })).toBe(false);
  });

  it("자기 account.id의 프로젝트만 보인다", () => {
    const projects = [
      { id: "p", ownerDirectoryId: "account-1", classification: "personal" as const },
      { id: "q", ownerDirectoryId: "account-2", classification: "company" as const },
    ];
    expect(visibleProjectIds("account-1", projects)).toEqual(["p"]);
    expect(visibleProjectIds("account-2", projects)).toEqual(["q"]);
    expect(visibleProjectIds("", projects)).toEqual([]);
    expect(classificationExpiresApprovals()).toBe(false);
  });

  it("프로필은 비밀 없이 저장되고 전송 허용이 없으면 API를 호출하지 않는다", () => {
    const saved = validateProfile({ id: "a", provider: "xai", modelId: "grok", tier: "high", transport: "api", billingMode: "metered", supportsTools: true, envVarName: "XAI_API_KEY" });
    expect(saved.ok && saved.stored.envVarName).toBe("XAI_API_KEY");
    expect(validateProfile({ ...cli, secretValue: "sk" }).ok).toBe(false);
    expect(validateProfile({ id: "c", provider: "xai", modelId: "grok", tier: "low", transport: "official-cli", billingMode: "unknown", supportsTools: false, token: "t" }).ok).toBe(false);
    expect(validateProfile({ id: "l", provider: "local", modelId: "qwen", tier: "low", transport: "local-http", billingMode: "unknown", supportsTools: true }).ok).toBe(false);
    const blocked = selectNextCall({ order: [cli, api], needsTools: false, allowExternal: false, hasPaidCeiling: false, localOnly: false, results: { cli: "quota" } });
    expect(blocked.calls.filter((id) => id === "api")).toHaveLength(0);
    const allowed = selectNextCall({ order: [cli, api], needsTools: false, allowExternal: true, hasPaidCeiling: true, localOnly: false, results: { cli: "quota", api: "ok" } });
    expect(allowed.calls).toEqual(["cli", "api"]);
    expect(mcpLinksUnchanged(["fixture"], ["fixture"])).toBe(true);
    expect(callAllowed(["complete"], "pay")).toBe(false);
  });

  it("순환 계획과 중복 요청은 작업 0건이다", () => {
    const roles = new Set(["exec"]);
    const tools = new Map([["exec", new Set(["complete"])]]);
    const cycle = acceptDelegate({
      requestId: "m1",
      existingRequestIds: new Set(),
      knownRoles: roles,
      allowedTools: tools,
      steps: [
        { key: "A", roleId: "exec", toolId: "complete", dependsOn: ["B"], outputKind: "patch" },
        { key: "B", roleId: "exec", toolId: "complete", dependsOn: ["A"], outputKind: "patch" },
      ],
    });
    expect(cycle.tasks).toBe(0);
    const missing = acceptDelegate({
      requestId: "m2",
      existingRequestIds: new Set(),
      knownRoles: roles,
      allowedTools: tools,
      steps: [{ key: "A", roleId: "ghost", toolId: "complete", dependsOn: [], outputKind: "patch" }],
    });
    expect(missing.tasks).toBe(0);
    const once = acceptDelegate({
      requestId: "m3",
      existingRequestIds: new Set(["m3"]),
      knownRoles: roles,
      allowedTools: tools,
      steps: [{ key: "A", roleId: "exec", toolId: "complete", dependsOn: [], outputKind: "patch" }],
    });
    expect(once.tasks).toBe(0);
    const steps = [
      { key: "B", roleId: "exec", toolId: "complete", dependsOn: ["A"], outputKind: "patch" },
      { key: "D", roleId: "exec", toolId: "complete", dependsOn: ["B", "C"], outputKind: "patch" },
    ];
    expect(readyKeys(steps, new Set(["B"]))).toEqual([]);
  });

  it("예산 예약과 정산은 한 번만 반영된다", () => {
    const limit = dollarsToMicros(1);
    const held = reserve({ limitMicros: limit, confirmedMicros: dollarsToMicros(0.6), reservedMicros: dollarsToMicros(0.25), requestMicros: dollarsToMicros(0.2) });
    const allowed = reserve({ limitMicros: limit, confirmedMicros: dollarsToMicros(0.6), reservedMicros: dollarsToMicros(0.25), requestMicros: dollarsToMicros(0.15) });
    expect(held.ok).toBe(false);
    expect(allowed.ok).toBe(true);
    const first = settle({ reservedMicros: allowed.reservedMicros, heldMicros: dollarsToMicros(0.15), actualMicros: dollarsToMicros(0.1), settledAttempt: null, attemptId: "a1" });
    const second = settle({ reservedMicros: first.reservedMicros, heldMicros: dollarsToMicros(0.15), actualMicros: dollarsToMicros(0.1), settledAttempt: first.settledAttempt, attemptId: "a1" });
    expect(second.confirmedDelta).toBe(0);
    expect(formatUsage(null)).toBe("미확인");
    expect(reserve({ limitMicros: 0, confirmedMicros: 0, reservedMicros: 0, requestMicros: 1 }).ok).toBe(false);
  });

  it("원본이 바뀌면 conflict이고 사용자 내용을 유지한다", () => {
    const original = "one";
    const user = "user edit";
    const result = reviewChange({ baseHash: sha256(original), currentHash: sha256(user), nextBytes: "model", currentBytes: user });
    expect(result.status).toBe("conflict");
    expect(result.kept).toBe(user);
  });

  it("기억은 결정과 최근 20통을 나누고 다른 프로젝트를 섞지 않는다", () => {
    let rows = applyMemoryOp([], { action: "add", workGroupId: "p", kind: "decision", body: "테이블은 페이지네이션" });
    rows = rows.map((row) => ({ ...row, userEdited: true }));
    rows = applyMemoryOp(rows, { action: "supersede", workGroupId: "p", kind: "decision", body: "덮어쓰기" });
    expect(rows.filter((row) => row.active).map((row) => row.body)).toContain("테이블은 페이지네이션");
    const messages: RawMessage[] = Array.from({ length: 21 }, (_, i) => ({ id: `m${i + 1}`, workGroupId: "p", body: `본문${i + 1}`, compressed: false }));
    messages.push({ id: "other", workGroupId: "q", body: "비밀", compressed: false });
    const versions = new Map<string, number>();
    const first = compress(messages.filter((m) => m.workGroupId === "p"), versions);
    const again = compress(first.messages, versions);
    expect(first.version).toBe(1);
    expect(again.version).toBe(1);
    const context = modelContext({ workGroupId: "p", rows, summary: first.summary, messages: first.messages });
    expect(context.memories).toContain("테이블은 페이지네이션");
    expect(context.recent).toHaveLength(20);
    expect(context.recent.join(" ")).not.toContain("비밀");
    expect(markdownFrom(rows, "p")).not.toContain("sk-");
  });

  it("지속 선호는 승인 뒤에만 역할 입력에 있고 규칙마다 결정이 필요하다", () => {
    const once = { action: "add" as const, workGroupId: "p", kind: "preference" as const, body: "이번만 테스트 건너뛰어" };
    expect(proposeWorkingRule([], once).created).toBe(0);
    expect(applyMemoryOp([], once)).toHaveLength(1);
    const durable = { action: "add" as const, workGroupId: "p", kind: "preference" as const, durable: true, topicKey: "package-manager", scope: "project" as const, sourceMessageId: "m1", body: "항상 yarn만 써" };
    expect(applyMemoryOp([], durable)).toHaveLength(0);
    const proposed = proposeWorkingRule([], durable);
    expect(proposed.created).toBe(1);
    expect(proposeWorkingRule(proposed.rules, durable).created).toBe(0);
    expect(proposeWorkingRule([], { ...durable, body: "항상 키는 sk-live-secret" }).created).toBe(0);
    expect(modelContext({ workGroupId: "p", rows: [], rules: proposed.rules, summary: "", messages: [] }).rules).toEqual([]);
    const approved = activateWorkingRule(proposed.rules, proposed.rules[0].id, true);
    const again = activateWorkingRule(approved.rules, proposed.rules[0].id, true);
    expect(approved.decisions).toBe(1);
    expect(again.decisions).toBe(0);
    const context = modelContext({ workGroupId: "p", rows: [], rules: approved.rules, summary: "", messages: [] });
    expect(context.rules).toEqual(["항상 yarn만 써"]);
    const messages: RawMessage[] = Array.from({ length: 21 }, (_, i) => ({ id: `m${i + 1}`, workGroupId: "p", body: `본문${i + 1}`, compressed: false }));
    const summarized = compress(messages, new Map());
    expect(modelContext({ workGroupId: "p", rows: [], rules: approved.rules, summary: summarized.summary, messages: summarized.messages }).rules).toEqual(context.rules);
    const next = proposeWorkingRule(approved.rules, { ...durable, sourceMessageId: "m2", body: "항상 pnpm만 써" });
    const replaced = activateWorkingRule(next.rules, next.rules.find((rule) => rule.status === "proposed")!.id, true);
    expect(approved.decisions + replaced.decisions).toBe(2);
    expect(replaced.rules.filter((rule) => rule.status === "active")).toHaveLength(1);
    expect(replaced.rules.some((rule) => rule.status === "replaced")).toBe(true);
    const edited = approved.rules.map((rule) => (rule.status === "active" ? { ...rule, userEdited: true } : rule));
    const blocked = proposeWorkingRule(edited, { ...durable, sourceMessageId: "m3", body: "항상 npm만 써" });
    expect(blocked.rules.some((rule) => rule.status === "declined")).toBe(true);
    expect(blocked.rules.find((rule) => rule.status === "active")?.body).toBe("항상 yarn만 써");
    expect(expireProposedRules(proposed.rules, false).every((rule) => rule.status === "expired")).toBe(true);
    const card = ruleCardView(approved.rules[0]);
    expect(card.operation).toBe("rule.activate");
    expect(card.reservationMicros).toBe(0);
    expect(card.confirmedMicros).toBe(null);
    expect(card.paths).toBe("");
    expect(card.futureRoleInput).toBe(true);
    const active = approved.rules[0];
    const write = ruleWritePath(active);
    expect(write.ok ? write.path : "").toBe("WORKING_RULES.md");
    expect(keepRuleAfterExportDecline(active).status).toBe("active");
    expect(ruleWritePath({ ...active, scope: "account" }).ok).toBe(false);
    const projects = [{ id: "p", ownerDirectoryId: "account-1", classification: "personal" as const }];
    expect(rulesForAccount("account-2", projects, approved.rules)).toEqual([]);
    expect(rulesForAccount("account-1", projects, approved.rules)).toHaveLength(1);
    resetPolicies();
    const first: ToolCard = { id: "r1", effect: "rule", approved: false, calls: 0 };
    const second: ToolCard = { id: "r2", effect: "rule", approved: false, calls: 0 };
    expect(decideCard({ card: first, roleId: "core", toolId: "rule.activate", revision: 1, path: "", accept: true }).auto).toBe(false);
    expect(needsFreshCard("rule", "core|rule.activate|1|", false)).toBe(true);
    decideCard({ card: second, roleId: "core", toolId: "rule.activate", revision: 1, path: "", accept: true });
    expect(first.calls + second.calls).toBe(2);
  });

  it("도구 결과 압축은 기본 꺼짐이고 통과율이 떨어지면 켜지지 않는다", () => {
    expect(defaultShrinkSwitch()).toEqual({ json: false, search: false, log: false, diff: false, file: false });
    const json = JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ id: i, note: "n".repeat(40), ...(i === 2 ? { error: "boom" } : {}) })));
    const prior = "PREFIX";
    const off = shrinkLatestTool({ transport: "api", role: "perform", kind: "json", enabled: false, text: json, prior });
    expect(off.applied).toBe(0);
    expect(off.text).toBe(json);
    const cli = shrinkLatestTool({ transport: "official-cli", role: "perform", kind: "json", enabled: true, text: json, prior });
    expect(cli.applied).toBe(0);
    expect(shrinkLatestTool({ transport: "api", role: "cto", kind: "json", enabled: true, text: json, prior }).applied).toBe(0);
    const evidence = shrinkLatestTool({ transport: "local-http", role: "verify", kind: "json", enabled: true, text: json, evidence: true, prior });
    expect(evidence.text).toBe(json);
    const shrunk = shrinkLatestTool({ transport: "local-http", role: "perform", kind: "json", enabled: true, text: json, prior });
    expect(shrunk.applied).toBe(1);
    expect(shrunk.prior).toBe(prior);
    expect(shrunk.text).toContain("\"count\":6");
    expect(shrunk.text).toContain("boom");
    expect(shrunk.storedBody).toContain("boom");
    expect(shrunk.confirmedTokens).toBe(null);
    expect(shrunk.callStatus).toBe("unchanged");
    const broken = "{".repeat(240);
    const failed = shrinkLatestTool({ transport: "api", role: "verify", kind: "json", enabled: true, text: broken, prior });
    expect(failed.failed).toBe(true);
    expect(failed.text).toBe(broken);
    expect(failed.callStatus).toBe("unchanged");
    const fileText = "export const value = 1;\n".repeat(20);
    const file = shrinkLatestTool({ transport: "api", role: "repair", kind: "file", enabled: true, text: fileText, relativePath: "src/a.ts", prior });
    expect(file.storedBody).toBe(null);
    expect(file.text).toContain("src/a.ts");
    expect(file.text).toContain(sha256(fileText));
    const search = shrinkLatestTool({ transport: "api", role: "perform", kind: "search", enabled: true, text: `src/a.ts:10: hit\n${"noise ".repeat(40)}\nsrc/b.ts:2: hit`, prior });
    expect(search.text).toContain("src/a.ts:10");
    expect(search.text).not.toContain("noise");
    const logged = shrinkLatestTool({ transport: "api", role: "perform", kind: "log", enabled: true, text: `info ${"step ".repeat(80)}\nERROR disk full\ninfo tail`, prior });
    expect(logged.text).toContain("ERROR disk full");
    expect(logged.text).toContain("info tail");
    expect(logged.text).not.toContain("step step");
    const diff = shrinkLatestTool({ transport: "api", role: "perform", kind: "diff", enabled: true, text: `diff --git a/a.ts b/a.ts\nindex 111..222\n--- a/a.ts\n+++ b/a.ts\n@@ -1 +1 @@\n context ${"c".repeat(200)}\n-old\n+new`, prior });
    expect(diff.text).toContain("diff --git");
    expect(diff.text).toContain("+new");
    expect(diff.text).not.toContain("index");
    const dropped = compressorDecision({ baselinePassRate: 1, nextPassRate: 0.8, baselineRetries: 1, nextRetries: 1, estimateTokens: 1000, confirmedTokens: null });
    expect(dropped.enabled).toBe(false);
    expect(dropped.confirmedTokens).toBe(null);
    expect(compressorDecision({ baselinePassRate: 1, nextPassRate: 1, baselineRetries: 1, nextRetries: 3, estimateTokens: 100, confirmedTokens: 4 }).enabled).toBe(false);
    const kept = compressorDecision({ baselinePassRate: 1, nextPassRate: 1, baselineRetries: 1, nextRetries: 1, estimateTokens: 1000, confirmedTokens: null });
    expect(kept.enabled).toBe(true);
    expect(kept.confirmedTokens).toBe(null);
    expect(kept.estimateTokens).not.toBe(kept.confirmedTokens);
    const manifest = contextManifest({ workGroupId: "p", roleId: "perform", profileId: "api", source: "tool", compressor: "json", estimateBefore: 100, estimateAfter: 40, confirmedTokens: null, excluded: [{ id: "design", reason: "principle" }] });
    expect(manifest.confirmedTokens).toBe(null);
    expect(manifest.estimateAfter).toBe(40);
  });

  it("채팅 승인은 도구를 호출하지 않고 결제와 삭제는 매번 카드가 필요하다", () => {
    resetPolicies();
    expect(chatApprovalInvokesTool("승인")).toBe(false);
    const normal: ToolCard = { id: "c1", effect: "normal", approved: false, calls: 0 };
    decideCard({ card: normal, roleId: "exec", toolId: "complete", revision: 1, path: "a.ts", accept: true });
    expect(needsFreshCard("normal", "exec|complete|1|a.ts", false)).toBe(false);
    setManual("exec|complete|1|a.ts");
    expect(needsFreshCard("normal", "exec|complete|1|a.ts", true)).toBe(true);
    const pay: ToolCard = { id: "c2", effect: "payment", approved: false, calls: 0 };
    decideCard({ card: pay, roleId: "exec", toolId: "pay", revision: 1, path: "", accept: true });
    expect(needsFreshCard("payment", "exec|pay|1|", false)).toBe(true);
    const again: ToolCard = { id: "c2", effect: "payment", approved: true, calls: 1 };
    expect(decideCard({ card: again, roleId: "exec", toolId: "pay", revision: 1, path: "", accept: true }).calls).toBe(1);
    expect(toolCallsAfterFailures(3)).toBe(0);
  });

  it("슬롯은 공식과 큐 상한을 따른다", () => {
    expect(recommendedSlots(4, 8 * 1024)).toBe(Math.max(1, Math.min(3, Math.floor((8192 - 1024) / 1024))));
    expect(recommendedSlots(2, 2 * 1024)).toBe(1);
    let running = 0;
    let claimed = 0;
    for (let i = 0; i < 4; i += 1) {
      const next = claimSlots({ mode: "parallel", projectCap: 4, slotBudget: 2, running, waitingApproval: 0 });
      running = next.running;
      if (next.claimed) claimed += 1;
    }
    expect(claimed).toBe(2);
    expect(claimSlots({ mode: "sequential", projectCap: 4, slotBudget: 8, running: 1, waitingApproval: 0 }).claimed).toBe(false);
    const tasks = [{ id: "t", version: 1, status: "queued" as const, failureCount: 0 }];
    expect(claimOne(tasks, "t", 1)).toBe(true);
    expect(claimOne(tasks, "t", 1)).toBe(false);
    const failing = { id: "f", version: 1, status: "queued" as const, failureCount: 0 };
    recordFailure(failing);
    recordFailure(failing);
    recordFailure(failing);
    expect(failing.status).toBe("operatorRequired");
    expect(toolCallsAfterFailures(failing.failureCount)).toBe(0);
  });

  it("폴더 밖과 보호 경로를 거절하고 경로 변경은 승인을 만료한다", () => {
    const root = path.join(os.tmpdir(), "devforge-root");
    expect(resolveInside(root, "docs/note.md").ok).toBe(true);
    expect(resolveInside(root, "../out.ts").ok).toBe(false);
    expect(resolveInside(root, ".env").ok).toBe(false);
    expect(resolveInside(root, ".git/config").ok).toBe(false);
    expect(folderChangeExpiresApprovals(root, path.join(root, "other"))).toBe(true);
  });

  it("자가진화 관찰은 제안 1건이고 실험 승인으로 릴리스하지 않는다", () => {
    expect(defaultEvolutionMode()).toBe("off");
    expect(chatStartsExperiment("승인", "normal")).toBe(false);
    expect(releaseFromExperimentApproval("experiment")).toBe(false);
    const ranges = [
      { file: "src/context/deduplicate.ts", start: 1, end: 4 },
      { file: "src/context/deduplicate.ts", start: 1, end: 4 },
    ];
    const first = observeDuplicates({ workGroupId: "devforge", baselineHash: "b", ranges, existing: [] });
    const second = observeDuplicates({ workGroupId: "devforge", baselineHash: "b", ranges, existing: first.proposals });
    expect(first.proposals.filter((item) => item.status === "open")).toHaveLength(1);
    expect(second.created).toBe(0);
    expect(first.externalWrites + first.sourceWrites).toBe(0);
    expect(screenTokens(10000, 7800, 0)).toBe("targetMet");
    expect(screenTokens(10000, 7800, 1)).toBe("fail");
    expect(screenTokens(10000, 9100, 0)).toBe("noGain");
    expect(screenTokens(0, 0, 0)).toBe("inconclusive");
  });

  it("이벤트 재접속, 복구, 근거, 심볼, 설계원칙을 구분한다", () => {
    const events = [
      { eventId: "e10", workGroupId: "p", seq: 10, type: "model.switched", costDelta: 1 },
      { eventId: "e10", workGroupId: "p", seq: 10, type: "model.switched", costDelta: 1 },
      { eventId: "e11", workGroupId: "p", seq: 11, type: "budget.held", costDelta: 2 },
      { eventId: "x", workGroupId: "q", seq: 12, type: "plan.created", costDelta: 9 },
    ];
    expect(eventsAfter(events, "p", 10).map((event) => event.seq)).toEqual([11]);
    expect(costOf(events.filter((event) => event.workGroupId === "p"))).toBe(3);
    expect(recoverPrepared({ phase: "prepared", actualHash: "h", expectedHash: "h", writesSoFar: 1 }).writes).toBe(1);
    expect(leaseExpiryRestarts()).toBe(false);
    expect(selectContext([{ id: "local", localOnly: true, text: "secret" }], false).externalTransfers).toBe(0);
    expect(goalComplete([{ id: "doc", verdict: "pass", artifactHash: "a" }, { id: "test", verdict: testNotExecuted(), artifactHash: "a" }], "a")).toBe(false);
    const index = [
      ...indexFunctions("p", "a.ts", "export function same() { return 1 }", "h1"),
      ...indexFunctions("q", "b.ts", "export function same() { return 2 }", "h2"),
    ];
    expect(lookup(index, "p", "same")).toHaveLength(1);
    const renamed = indexFunctions("p", "a.ts", "export function renamed() { return 1 }", "h3");
    expect(lookup(renamed, "p", "same")).toHaveLength(0);
    expect(principlesBeforeEdit("- 목록 테이블은 페이지네이션을 쓴다", "전체 목록").violated).toContain("페이지네이션");
    expect(principlesBeforeEdit("", "전체 목록").pass).toBe(true);
    expect(coreMayOverwriteDesign()).toBe(false);
  });
});
