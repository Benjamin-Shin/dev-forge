import { describe, expect, it, vi } from "vitest";
import {
  activityIntervalMs,
  allowNotice,
  authorizationParameters,
  acceptHandoffUrl,
  adminMfaBody,
  buildCentralLogout,
  centralAdminGate,
  classifyCentralResponse,
  enjoyApiUrl,
  finishLogin,
  firstLoginProfile,
  guardSession,
  handoffBody,
  idleBlock,
  idTokenAccepted,
  inspectSession,
  matchServiceUser,
  maximumBlock,
  mayRefreshAccessToken,
  mayRefreshForHandoff,
  maySetLoginCookie,
  readAdminMfaResult,
  readHandoffResult,
  readSsoConfig,
  registeredCallbackUrl,
  registeredService,
  safeNextPath,
  shouldReportActivity,
  touchActivity,
  type CentralResult,
  type LocalSession,
  type StoredUser,
} from "@/domain/sso";

const user: StoredUser = {
  id: "u1",
  issuer: registeredService.issuer,
  subject: "subject-1",
  directoryId: "account-1",
  displayName: "기존 사용자",
  role: "ADMIN",
  status: "active",
  accessVersion: 4,
};

function session(overrides: Partial<LocalSession> = {}): LocalSession {
  return {
    v: 1,
    accessToken: "access",
    refreshToken: "refresh",
    idToken: "id",
    accountId: "account-1",
    issuer: registeredService.issuer,
    subject: "subject-1",
    accessExpiresAt: 10_000,
    maxExpiresAt: 20_000,
    serverOffsetMs: 0,
    lastActivityAt: null,
    csrf: "csrf-1",
    ...overrides,
  };
}

function okCentral(overrides: Partial<Extract<CentralResult, { kind: "ok" }>> = {}): CentralResult {
  return {
    kind: "ok",
    accountId: "account-1",
    displayName: "기존 사용자",
    expiresAt: 20_000,
    serverTime: 1_000,
    maxExpiresAt: 20_000,
    serviceRole: "member",
    adminMfaRequired: false,
    ...overrides,
  };
}

describe("Enjoy ID SSO", () => {
  it("등록된 콜백만 인가 요청에 넣고 PKCE 실패는 세션을 만들지 않는다", async () => {
    const params = authorizationParameters({
      redirectUri: registeredService.redirectUri,
      challenge: "challenge",
      state: "state",
      nonce: "nonce",
      reauthenticate: true,
    });
    expect(params.redirect_uri).toBe("https://df.enjoydev.net/auth/callback");
    expect(params.code_challenge_method).toBe("S256");
    expect(params.scope).toBe("openid email profile");
    expect(params.prompt).toBe("login");
    expect(params).not.toHaveProperty("client_secret");
    expect(idTokenAccepted(
      { issuer: registeredService.issuer, clientId: registeredService.clientId },
      { iss: registeredService.issuer, sub: "subject-1", aud: "other-client", exp: 100 },
      1,
    )).toBe(false);
    const start = vi.fn(async () => true);
    const result = await finishLogin({
      oidcOk: false,
      now: 1_000,
      csrf: "csrf",
      issuer: registeredService.issuer,
      subject: "subject-1",
      accessToken: "access",
      refreshToken: null,
      idToken: null,
      accessExpiresAt: 5_000,
      start,
      current: async () => okCentral(),
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(start).not.toHaveBeenCalled();
    expect(maySetLoginCookie(result)).toBe(false);
  });

  it("session/start가 실패하면 로그인 완료 상태가 없다", async () => {
    const current = vi.fn(async () => okCentral());
    const result = await finishLogin({
      oidcOk: true,
      now: 1_000,
      csrf: "csrf",
      issuer: registeredService.issuer,
      subject: "subject-1",
      accessToken: "access",
      refreshToken: null,
      idToken: null,
      accessExpiresAt: 5_000,
      start: async () => false,
      current,
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(current).not.toHaveBeenCalled();
    expect(result).toEqual({ kind: "deny", notice: "session_start_failed" });
    expect(maySetLoginCookie(result)).toBe(false);
  });

  it("보호 요청은 중앙 세션 뒤에 업무 권한을 본다", async () => {
    const current = vi.fn(async () => okCentral());
    const lookup = vi.fn(async () => ({ kind: "matched" as const, user, next: { ...user, status: "stopped" as const } }));
    const stopped = await inspectSession({ now: 1_000, session: session(), current, lookup });
    expect(current).toHaveBeenCalledWith("access");
    expect(stopped).toEqual({ kind: "deny", notice: "stopped", clear: true });
    const unavailable = await inspectSession({
      now: 1_000,
      session: session(),
      current: async () => ({ kind: "unavailable" }),
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(unavailable).toEqual({ kind: "deny", notice: "central_unavailable", clear: false });
  });

  it("access token만 갱신하고 종료된 세션은 갱신하지 않는다", async () => {
    const refresh = vi.fn(async () => ({ accessToken: "next", refreshToken: "next-refresh", accessExpiresAt: 9_000 }));
    const ended = await guardSession({
      now: 1_000,
      session: session(),
      current: async () => ({ kind: "expired", reauthenticate: true }),
      refresh,
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(refresh).not.toHaveBeenCalled();
    expect(ended).toEqual({ kind: "deny", notice: "reauthenticate", clear: false });
    expect(mayRefreshAccessToken({ sessionEnded: true, maximumReached: false, hasRefreshToken: true })).toBe(false);

    const calls: string[] = [];
    const renewed = await guardSession({
      now: 1_000,
      session: session({ accessExpiresAt: 500 }),
      current: async (token) => {
        calls.push(token);
        return token === "next" ? okCentral() : { kind: "token_rejected" };
      },
      refresh,
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(calls).toEqual(["access", "next"]);
    expect(renewed.kind).toBe("allow");
  });

  // 2026-12-14 | 재인증 회귀 검증 | 핸드오프용 세션 보존과 업무 접근 허용을 구분한다.
  it.each([
    { reauthenticate: true, notice: "reauthenticate", clear: false },
    { reauthenticate: false, notice: "session_expired", clear: true },
  ] as const)("중앙 만료 후 재인증=$reauthenticate이면 업무 접근을 거절하고 clear=$clear로 처리한다", async ({ reauthenticate, notice, clear }) => {
    const local = session();
    const before = { ...local };
    const current = vi.fn(async (): Promise<CentralResult> => ({ kind: "expired", reauthenticate }));
    const refresh = vi.fn(async () => ({ accessToken: "next", refreshToken: "next-refresh", accessExpiresAt: 9_000 }));
    const lookup = vi.fn(async () => ({ kind: "matched" as const, user, next: user }));
    const input = { now: 1_000, session: local, current, lookup };

    expect(await inspectSession(input)).toEqual({ kind: "deny", notice, clear });
    expect(await guardSession({ ...input, refresh })).toEqual({ kind: "deny", notice, clear });
    expect(refresh).not.toHaveBeenCalled();
    expect(lookup).not.toHaveBeenCalled();
    expect(local).toEqual(before);
  });

  it("idle 0은 미사용으로 끊지 않고 최대 시각은 유지한다", () => {
    const now = 100_000;
    expect(idleBlock(0, now - 86_400_000, now)).toBe(false);
    expect(idleBlock(null, now - 86_400_000, now)).toBe(false);
    expect(maximumBlock({ maxExpiresAt: now - 1 }, now)).toBe(true);
    const current = session({ maxExpiresAt: 50_000, lastActivityAt: 1 });
    expect(touchActivity(current, now).maxExpiresAt).toBe(50_000);
  });

  it("백그라운드 조회는 활동을 보고하지 않는다", () => {
    const now = 100_000;
    expect(shouldReportActivity("background", null, now)).toBe(false);
    expect(shouldReportActivity("user", now - 1_000, now)).toBe(false);
    expect(shouldReportActivity("user", now - activityIntervalMs, now)).toBe(true);
  });

  it("로그아웃과 정지 다음은 보호 요청을 거절한다", async () => {
    expect(classifyCentralResponse(401, { error: "session_expired", reason: "logout", reauthenticate: true })).toEqual({
      kind: "expired",
      reauthenticate: true,
    });
    expect(classifyCentralResponse(403, { code: "user_suspended" })).toEqual({ kind: "user_suspended" });
    const denied = await inspectSession({
      now: 1_000,
      session: session(),
      current: async () => ({ kind: "user_suspended" }),
      lookup: async () => ({ kind: "matched", user, next: user }),
    });
    expect(denied).toEqual({ kind: "deny", notice: "user_suspended", clear: true });
  });

  it("기존 역할은 유지하고 이메일만으로는 합치지 않는다", () => {
    const renamed = matchServiceUser([user], {
      accountId: "account-1",
      issuer: registeredService.issuer,
      subject: "subject-2",
      displayName: "새 이름",
    });
    expect(renamed.kind).toBe("matched");
    if (renamed.kind === "matched") {
      expect(renamed.next.role).toBe("ADMIN");
      expect(renamed.next.status).toBe("active");
      expect(renamed.next.accessVersion).toBe(4);
      expect(renamed.next.subject).toBe("subject-2");
      expect(renamed.user.displayName).toBe("기존 사용자");
    }
    const emailOnly = matchServiceUser([user], {
      accountId: "other-account",
      issuer: registeredService.issuer,
      subject: "someone-else",
      displayName: "기존 사용자",
    });
    expect(emailOnly).toEqual({ kind: "unregistered" });
    const linked = matchServiceUser([{ ...user, directoryId: null }], {
      accountId: "account-9",
      issuer: registeredService.issuer,
      subject: "subject-1",
    });
    expect(linked.kind).toBe("matched");
    if (linked.kind === "matched") expect(linked.next.directoryId).toBe("account-9");
  });

  it("세션 API 주소는 v1을 한 번만 붙이고 로그아웃 복귀는 등록된 주소만 쓴다", () => {
    expect(enjoyApiUrl(registeredService.apiUrl, "session/start")).toBe("https://api.enjoydev.net/v1/session/start");
    expect(enjoyApiUrl(`${registeredService.apiUrl}/`, "session/current")).toBe("https://api.enjoydev.net/v1/session/current");
    const target = buildCentralLogout("https://id.example/end", registeredService.logoutUri, null, registeredService.clientId);
    expect(target).toContain("post_logout_redirect_uri=https%3A%2F%2Fdf.enjoydev.net%2F");
    expect(target).not.toContain("evil.example");
    expect(buildCentralLogout(null, registeredService.logoutUri, null, registeredService.clientId)).toBeNull();
    expect(registeredCallbackUrl("http://localhost:3000/auth/callback?code=1&state=2").href).toBe("https://df.enjoydev.net/auth/callback?code=1&state=2");
    expect(safeNextPath("https://evil.example")).toBe("/");
    expect(allowNotice("javascript:alert(1)")).toBeNull();
  });

  it("중앙 관리자와 핸드오프는 응답과 서버 경로만 믿는다", () => {
    const admin = classifyCentralResponse(200, {
      account: { id: "account-1" },
      serviceRole: "admin",
      adminMfaRequired: false,
    });
    expect(admin.kind).toBe("ok");
    if (admin.kind === "ok") expect(centralAdminGate(admin)).toBe("admin");
    const pending = classifyCentralResponse(200, {
      account: { id: "account-1" },
      serviceRole: "admin",
      adminMfaRequired: true,
    });
    expect(pending.kind).toBe("ok");
    if (pending.kind === "ok") expect(centralAdminGate(pending)).toBe("mfa");
    const member = classifyCentralResponse(200, { account: { id: "account-1" }, serviceRole: "member" });
    expect(member.kind).toBe("ok");
    if (member.kind === "ok") expect(centralAdminGate(member)).toBe("member");
    expect(centralAdminGate({ serviceRole: null, adminMfaRequired: false })).toBe("unavailable");
    expect(firstLoginProfile({ accountId: "account-9", issuer: registeredService.issuer, subject: "subject-9", displayName: "새 사용자" }).role).toBe("USER");
    expect(handoffBody("logout")).toEqual({ intent: "logout", returnPath: "/" });
    expect(handoffBody("reauthenticate")).toEqual({ intent: "reauthenticate", returnPath: "/auth/login" });
    expect(adminMfaBody()).toEqual({ returnPath: "/admin" });
    expect(acceptHandoffUrl("https://auth.enjoydev.net/handoff/once")).toBe("https://auth.enjoydev.net/handoff/once");
    expect(acceptHandoffUrl("https://evil.example/handoff")).toBeNull();
    expect(acceptHandoffUrl("http://auth.enjoydev.net/handoff")).toBeNull();
    expect(readHandoffResult(403, { handoffUrl: "https://auth.enjoydev.net/handoff/once" }).kind).toBe("mismatch");
    expect(readHandoffResult(200, { handoffUrl: "https://auth.enjoydev.net/handoff/once" })).toEqual({
      kind: "redirect",
      handoffUrl: "https://auth.enjoydev.net/handoff/once",
    });
    expect(readHandoffResult(200, {}).kind).toBe("failed");
    expect(readAdminMfaResult(200, { required: true, handoffUrl: "https://auth.enjoydev.net/mfa" }).kind).toBe("redirect");
    expect(readAdminMfaResult(200, { required: false, returnTo: "https://evil.example" }).kind).toBe("failed");
    expect(readAdminMfaResult(200, { required: false, returnTo: "/admin" })).toEqual({ kind: "recheck", path: "/admin" });
    expect(mayRefreshForHandoff({ accessTokenExpired: true, sessionEnded: true, maximumReached: false, hasRefreshToken: true })).toBe(false);
    expect(mayRefreshForHandoff({ accessTokenExpired: true, sessionEnded: false, maximumReached: false, hasRefreshToken: true })).toBe(true);
  });

  it("다른 Client와 비밀 없는 설정은 로그인할 수 없다", () => {
    expect(readSsoConfig({
      ENJOY_SSO_WEB_CLIENT_ID: "other",
      ENJOY_SSO_WEB_CLIENT_SECRET: "secret",
      AUTH_SECRET: "auth-secret",
    }).ok).toBe(false);
    expect(readSsoConfig({ AUTH_SECRET: "auth-secret" }).ok).toBe(false);
    const ready = readSsoConfig({
      ENJOYID_CLIENT_ID: registeredService.clientId,
      ENJOYID_CLIENT_SECRET: "secret",
      ENJOYID_ISSUER: registeredService.issuer,
      AUTH_SECRET: "auth-secret",
    });
    expect(ready.ok).toBe(true);
    if (ready.ok) expect(ready.config.redirectUri).toBe(registeredService.redirectUri);
  });
});
