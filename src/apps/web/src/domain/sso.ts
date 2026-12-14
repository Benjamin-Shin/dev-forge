import { acceptCallback } from "@/domain/identity";
import { z } from "zod";

export const registeredService = {
  clientId: "8109d41f-41d0-4c7b-9b3b-cf54f49cf680",
  issuer: "https://tynpcelplhlrrtgmegar.supabase.co/auth/v1",
  apiUrl: "https://api.enjoydev.net/v1",
  redirectUri: "https://df.enjoydev.net/auth/callback",
  logoutUri: "https://df.enjoydev.net/",
  scope: "openid email profile",
} as const;

export const activityIntervalMs = 15_000;

export type NoticeCode =
  | "callback_rejected"
  | "session_start_failed"
  | "central_unavailable"
  | "unregistered"
  | "stopped"
  | "conflict"
  | "store"
  | "membership_required"
  | "account_dormant"
  | "user_suspended"
  | "session_expired"
  | "reauthenticate"
  | "end_failed"
  | "handoff_mismatch"
  | "forbidden"
  | "config";

export type StoredUser = {
  id: string;
  issuer: string;
  subject: string;
  directoryId: string | null;
  displayName: string;
  role: "ADMIN" | "USER";
  status: "active" | "stopped";
  accessVersion: number;
};

export type MatchClaim = {
  accountId: string;
  issuer: string;
  subject: string;
  displayName?: string;
};

export type LookupResult =
  | { kind: "matched"; user: StoredUser; next: StoredUser }
  | { kind: "unregistered" }
  | { kind: "conflict" }
  | { kind: "store" };

export type LocalSession = {
  v: 1;
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  accountId: string;
  issuer: string;
  subject: string;
  accessExpiresAt: number;
  maxExpiresAt: number | null;
  serverOffsetMs: number;
  lastActivityAt: number | null;
  csrf: string;
};

export type OidcTxn = {
  v: 1;
  state: string;
  nonce: string;
  verifier: string;
  redirectUri: string;
};

export type CentralResult =
  | {
      kind: "ok";
      accountId: string;
      displayName?: string;
      expiresAt: number | null;
      serverTime: number | null;
      maxExpiresAt: number | null;
      serviceRole: "admin" | "member" | null;
      adminMfaRequired: boolean;
    }
  | { kind: "expired"; reauthenticate: boolean }
  | { kind: "token_rejected" }
  | { kind: "membership_required" }
  | { kind: "account_dormant" }
  | { kind: "user_suspended" }
  | { kind: "forbidden" }
  | { kind: "unavailable" };

export type SsoConfig = {
  issuer: string;
  apiUrl: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  logoutUri: string;
  authSecret: string;
};

const currentBody = z
  .object({
    account: z
      .object({
        id: z.string().min(1),
        nickname: z.string().nullish(),
        displayName: z.string().nullish(),
      })
      .passthrough(),
    expiresAt: z.string().nullish(),
    serverTime: z.string().nullish(),
    maxExpiresAt: z.string().nullish(),
    serviceRole: z.enum(["admin", "member"]).optional(),
    adminMfaRequired: z.boolean().optional(),
  })
  .passthrough();

const errorBody = z
  .object({
    error: z.string().optional(),
    code: z.string().optional(),
    reason: z.string().optional(),
    reauthenticate: z.boolean().optional(),
  })
  .passthrough();

/**
 * 등록된 Client와 같은 서버 설정만 읽는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | Enjoy ID confidential client 환경 확인
 */
export function readSsoConfig(env: Record<string, string | undefined>): { ok: true; config: SsoConfig } | { ok: false; reason: "missing" | "client" } {
  const clientId = filled(env.ENJOY_SSO_WEB_CLIENT_ID) ?? filled(env.ENJOYID_CLIENT_ID) ?? registeredService.clientId;
  const clientSecret = filled(env.ENJOY_SSO_WEB_CLIENT_SECRET) ?? filled(env.ENJOYID_CLIENT_SECRET);
  const issuer = filled(env.ENJOY_SSO_ISSUER) ?? filled(env.ENJOYID_ISSUER) ?? registeredService.issuer;
  const apiUrl = trimSlash(filled(env.ENJOY_SSO_API_URL) ?? registeredService.apiUrl);
  const redirectUri = filled(env.ENJOY_SSO_REDIRECT_URI) ?? registeredService.redirectUri;
  const logoutUri = filled(env.ENJOY_SSO_LOGOUT_URI) ?? filled(env.ENJOYID_LOGOUT_URL) ?? registeredService.logoutUri;
  const authSecret = filled(env.AUTH_SECRET) ?? filled(env.NEXTAUTH_SECRET);
  if (!clientSecret || !authSecret) return { ok: false, reason: "missing" };
  if (
    clientId !== registeredService.clientId ||
    issuer !== registeredService.issuer ||
    apiUrl !== registeredService.apiUrl ||
    redirectUri !== registeredService.redirectUri ||
    logoutUri !== registeredService.logoutUri
  ) {
    return { ok: false, reason: "client" };
  }
  return { ok: true, config: { issuer, apiUrl, clientId, clientSecret, redirectUri, logoutUri, authSecret } };
}

/**
 * 인가 요청에 넣을 공개 파라미터를 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 등록된 콜백과 PKCE S256만 사용
 */
export function authorizationParameters(input: { redirectUri: string; challenge: string; state: string; nonce: string; reauthenticate: boolean }): Record<string, string> {
  const params: Record<string, string> = {
    redirect_uri: input.redirectUri,
    scope: registeredService.scope,
    code_challenge: input.challenge,
    code_challenge_method: "S256",
    state: input.state,
    nonce: input.nonce,
  };
  if (input.reauthenticate) params.prompt = "login";
  return params;
}

/**
 * 중앙 API 경로를 /v1 중복 없이 붙인다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 API 기준 주소 결합
 */
export function enjoyApiUrl(apiUrl: string, path: "session/start" | "session/current" | "session/activity" | "session/end" | "session/handoff" | "session/admin-mfa/start"): string {
  const base = apiUrl.endsWith("/") ? apiUrl : `${apiUrl}/`;
  return new URL(path, base).href;
}

/**
 * ID 토큰의 발급자, 대상, 만료를 확인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 다른 Client 토큰 거부
 */
export function idTokenAccepted(
  expected: { issuer: string; clientId: string },
  claims: { iss?: string; sub?: string; aud?: string | string[]; exp?: number; azp?: string },
  nowSec: number,
): boolean {
  if (!claims.iss || !claims.sub || claims.exp === undefined) return false;
  if (claims.azp && claims.azp !== expected.clientId) return false;
  const audience = Array.isArray(claims.aud) ? (claims.aud.includes(expected.clientId) ? expected.clientId : "") : (claims.aud ?? "");
  return acceptCallback(
    expected,
    { issuer: claims.iss, audience, subject: claims.sub, expiresAt: claims.exp, now: nowSec },
    expected.clientId,
  ).ok;
}

/**
 * 로그인 완료 쿠키를 만들어도 되는지 본다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | session/start 성공 전 쿠키 금지
 */
export function maySetLoginCookie(result: { kind: string }): boolean {
  return result.kind === "allow";
}

/**
 * 중앙 응답을 접근 판정으로 나눈다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 만료와 회원 상태 구분
 * 2026-12-14 | serviceRole과 OTP 필요 여부 | 중앙 관리자 판정을 응답에서 읽음
 */
export function classifyCentralResponse(status: number, body: unknown): CentralResult {
  if (status >= 200 && status < 300) {
    const parsed = currentBody.safeParse(body);
    if (!parsed.success) return { kind: "unavailable" };
    return {
      kind: "ok",
      accountId: parsed.data.account.id,
      displayName: centralDisplayName(parsed.data.account),
      expiresAt: parseTime(parsed.data.expiresAt),
      serverTime: parseTime(parsed.data.serverTime),
      maxExpiresAt: parseTime(parsed.data.maxExpiresAt),
      serviceRole: parsed.data.serviceRole ?? null,
      adminMfaRequired: parsed.data.adminMfaRequired === true,
    };
  }
  const parsed = errorBody.safeParse(body);
  const code = parsed.success ? parsed.data.code ?? parsed.data.error ?? "" : "";
  if (status === 401 && code === "session_expired") {
    return { kind: "expired", reauthenticate: parsed.success ? parsed.data.reauthenticate !== false : true };
  }
  if (status === 401) return { kind: "token_rejected" };
  if (status === 403 && code === "membership_required") return { kind: "membership_required" };
  if (status === 403 && code === "account_dormant") return { kind: "account_dormant" };
  if (status === 403 && code === "user_suspended") return { kind: "user_suspended" };
  if (status === 403 || (status >= 400 && status < 500)) return { kind: "forbidden" };
  return { kind: "unavailable" };
}

/**
 * 기존 서비스 사용자와 중앙 account.id를 맞춘다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 이메일 병합 없이 기존 역할 유지
 */
export function matchServiceUser(users: StoredUser[], claim: MatchClaim): LookupResult {
  const byAccount = users.filter((user) => user.directoryId === claim.accountId);
  const bySubject = users.filter((user) => user.issuer === claim.issuer && user.subject === claim.subject);
  if (byAccount.length > 1 || bySubject.length > 1) return { kind: "conflict" };
  if (byAccount.length === 1) {
    const user = byAccount[0]!;
    if (user.issuer !== claim.issuer) return { kind: "conflict" };
    const owner = users.find((row) => row.id !== user.id && row.issuer === claim.issuer && row.subject === claim.subject);
    if (owner) return { kind: "conflict" };
    return { kind: "matched", user, next: nextProfile(user, claim) };
  }
  if (bySubject.length === 1) {
    const user = bySubject[0]!;
    if (user.directoryId && user.directoryId !== claim.accountId) return { kind: "conflict" };
    return { kind: "matched", user, next: nextProfile(user, claim) };
  }
  return { kind: "unregistered" };
}

/**
 * 첫 성공 로그인에 만들 로컬 프로필이다. 관리자 역할은 넣지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | account.id 매핑만 하고 중앙 관리자를 복제하지 않음
 */
export function firstLoginProfile(claim: MatchClaim): Omit<StoredUser, "id"> {
  const displayName = claim.displayName?.trim() || claim.accountId;
  return {
    issuer: claim.issuer,
    subject: claim.subject,
    directoryId: claim.accountId,
    displayName,
    role: "USER",
    status: "active",
    accessVersion: 1,
  };
}

export type CentralAdmin = "admin" | "mfa" | "member" | "unavailable";

/**
 * 이번 중앙 응답만으로 관리자 화면 진입을 가른다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | serviceRole과 OTP 완료 전 차단
 */
export function centralAdminGate(input: { serviceRole: "admin" | "member" | null; adminMfaRequired: boolean } | null): CentralAdmin {
  if (!input || input.serviceRole === null) return "unavailable";
  if (input.serviceRole === "admin" && input.adminMfaRequired) return "mfa";
  if (input.serviceRole === "admin") return "admin";
  return "member";
}

/**
 * 핸드오프에 넣는 복귀 경로는 서버 상수만 쓴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 브라우저 returnTo를 전달하지 않음
 */
export function handoffBody(intent: "logout" | "reauthenticate"): { intent: "logout" | "reauthenticate"; returnPath: string } {
  return { intent, returnPath: intent === "logout" ? "/" : "/auth/login" };
}

/**
 * 관리자 OTP 복귀 경로다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 관리자 진입은 /admin
 */
export function adminMfaBody(): { returnPath: "/admin" } {
  return { returnPath: "/admin" };
}

/**
 * 핸드오프 주소는 Enjoy ID https 주소만 받는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 임의 URL 이동 거부
 */
export function acceptHandoffUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname;
    if (host !== "enjoydev.net" && !host.endsWith(".enjoydev.net")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * 핸드오프 API 결과를 이동 또는 실패로 나눈다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 403은 다른 브라우저 로그인을 유지
 */
export function readHandoffResult(status: number, body: unknown): { kind: "redirect"; handoffUrl: string } | { kind: "mismatch" } | { kind: "failed" } {
  if (status === 403) return { kind: "mismatch" };
  if (status < 200 || status >= 300) return { kind: "failed" };
  const handoffUrl = acceptHandoffUrl(body && typeof body === "object" ? (body as { handoffUrl?: unknown }).handoffUrl : null);
  return handoffUrl ? { kind: "redirect", handoffUrl } : { kind: "failed" };
}

/**
 * 관리자 OTP 시작 결과다. required가 아니면 내부 경로로만 돌아간다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | OTP 완료 전 관리자 화면을 열지 않음
 */
export function readAdminMfaResult(status: number, body: unknown): { kind: "redirect"; handoffUrl: string } | { kind: "recheck"; path: "/admin" } | { kind: "failed" } {
  if (status < 200 || status >= 300 || !body || typeof body !== "object") return { kind: "failed" };
  const row = body as { required?: unknown; handoffUrl?: unknown; returnTo?: unknown };
  if (row.required === true) {
    const handoffUrl = acceptHandoffUrl(row.handoffUrl);
    return handoffUrl ? { kind: "redirect", handoffUrl } : { kind: "failed" };
  }
  if (row.required === false && (row.returnTo === undefined || row.returnTo === "/admin" || row.returnTo === "/")) {
    return { kind: "recheck", path: "/admin" };
  }
  return { kind: "failed" };
}

/**
 * 핸드오프 증명용 갱신이다. 끝난 서비스 세션은 갱신하지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 갱신 토큰을 업무 세션으로 저장하지 않기 위한 조건
 */
export function mayRefreshForHandoff(input: { accessTokenExpired: boolean; sessionEnded: boolean; maximumReached: boolean; hasRefreshToken: boolean }): boolean {
  if (!input.accessTokenExpired || input.sessionEnded || input.maximumReached) return false;
  return input.hasRefreshToken;
}

/**
 * 최대 로그인 시각이 지났는지 본다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 활동으로 최대 시간을 늘리지 않음
 */
export function maximumBlock(session: { maxExpiresAt: number | null }, serverNow: number): boolean {
  return session.maxExpiresAt !== null && serverNow >= session.maxExpiresAt;
}

/**
 * 미사용 만료를 로컬에서 적용한다. 0과 null은 자동 종료하지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | idle 0은 로컬 종료를 만들지 않음
 */
export function idleBlock(idleMinutes: number | null, lastActivityAt: number | null, now: number): boolean {
  if (idleMinutes === null || idleMinutes === 0 || lastActivityAt === null) return false;
  return now - lastActivityAt >= idleMinutes * 60_000;
}

/**
 * 활동 시각만 바꾸고 최대 만료는 그대로 둔다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 활동 보고가 최대 세션을 연장하지 않음
 */
export function touchActivity(session: LocalSession, now: number): LocalSession {
  return { ...session, lastActivityAt: now };
}

/**
 * 사용자 동작만 활동으로 보고한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 백그라운드 조회는 15초 제한과 별도로 제외
 */
export function shouldReportActivity(trigger: "user" | "background", lastActivityAt: number | null, now: number): boolean {
  if (trigger !== "user") return false;
  if (lastActivityAt === null) return true;
  return now - lastActivityAt >= activityIntervalMs;
}

/**
 * 끝난 서비스 세션은 갱신하지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | access token 갱신과 세션 종료를 구분
 */
export function mayRefreshAccessToken(input: { sessionEnded: boolean; maximumReached: boolean; hasRefreshToken: boolean }): boolean {
  if (input.sessionEnded || input.maximumReached) return false;
  return input.hasRefreshToken;
}

/**
 * 쿠키에 담긴 로그인 거래인지 확인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | state와 PKCE verifier 보관값 확인
 */
export function isOidcTxn(value: unknown): value is OidcTxn {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<OidcTxn>;
  return row.v === 1 && typeof row.state === "string" && typeof row.nonce === "string" && typeof row.verifier === "string" && row.redirectUri === registeredService.redirectUri;
}

/**
 * 쿠키에 담긴 서비스 세션인지 확인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 쿠키 형식 확인
 */
export function isLocalSession(value: unknown): value is LocalSession {
  if (!value || typeof value !== "object") return false;
  const row = value as Partial<LocalSession>;
  return row.v === 1 && typeof row.accessToken === "string" && typeof row.accountId === "string" && typeof row.issuer === "string" && typeof row.subject === "string" && typeof row.csrf === "string" && typeof row.accessExpiresAt === "number";
}

/**
 * 보호 페이지에서 갱신 없이 중앙 세션을 확인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 페이지 렌더에서는 토큰을 갱신하지 않음
 */
export async function inspectSession(input: {
  now: number;
  session: LocalSession;
  current: (accessToken: string) => Promise<CentralResult>;
  lookup: (claim: MatchClaim) => Promise<LookupResult>;
}): Promise<{ kind: "allow"; user: StoredUser; centralAdmin: CentralAdmin } | { kind: "refresh" } | { kind: "deny"; notice: NoticeCode; clear: boolean }> {
  if (maximumBlock(input.session, input.now + input.session.serverOffsetMs)) {
    return { kind: "deny", notice: "session_expired", clear: true };
  }
  if (input.now >= input.session.accessExpiresAt) return { kind: "refresh" };
  const central = await input.current(input.session.accessToken);
  if (central.kind === "token_rejected") return input.session.refreshToken ? { kind: "refresh" } : { kind: "deny", notice: "reauthenticate", clear: false };
  return settleCentral(input.session, input.now, central, input.lookup);
}

/**
 * 갱신이 필요한 요청에서 access token을 한 번만 다시 받는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 종료된 세션의 갱신 거부
 */
export async function guardSession(input: {
  now: number;
  session: LocalSession;
  current: (accessToken: string) => Promise<CentralResult>;
  refresh: (refreshToken: string) => Promise<{ accessToken: string; refreshToken: string | null; accessExpiresAt: number } | null>;
  lookup: (claim: MatchClaim) => Promise<LookupResult>;
}): Promise<{ kind: "allow"; user: StoredUser; session: LocalSession; centralAdmin: CentralAdmin } | { kind: "deny"; notice: NoticeCode; clear: boolean }> {
  let session = input.session;
  if (maximumBlock(session, input.now + session.serverOffsetMs)) {
    return { kind: "deny", notice: "session_expired", clear: true };
  }
  let central = await input.current(session.accessToken);
  if (central.kind === "token_rejected") {
    const refreshed = await refreshOnce(input, session);
    if (!refreshed) return { kind: "deny", notice: "reauthenticate", clear: false };
    session = refreshed;
    central = await input.current(session.accessToken);
  }
  const settled = await settleCentral(session, input.now, central, input.lookup);
  if (settled.kind === "refresh") return { kind: "deny", notice: "reauthenticate", clear: true };
  if (settled.kind === "deny") return settled;
  return { kind: "allow", user: settled.user, session: withCentralTimes(session, input.now, central), centralAdmin: settled.centralAdmin };
}

/**
 * 인가 코드 교환 뒤 중앙 세션이 생긴 다음에만 로그인 세션을 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | session/start 실패 시 쿠키를 만들지 않음
 */
export async function finishLogin(input: {
  oidcOk: boolean;
  now: number;
  csrf: string;
  issuer: string;
  subject: string;
  accessToken: string;
  refreshToken: string | null;
  idToken: string | null;
  accessExpiresAt: number;
  start: () => Promise<boolean>;
  current: (accessToken: string) => Promise<CentralResult>;
  lookup: (claim: MatchClaim) => Promise<LookupResult>;
}): Promise<{ kind: "allow"; session: LocalSession; user: StoredUser } | { kind: "deny"; notice: NoticeCode }> {
  if (!input.oidcOk || input.accessExpiresAt <= input.now) return { kind: "deny", notice: "callback_rejected" };
  const started = await input.start();
  if (!started) return { kind: "deny", notice: "session_start_failed" };
  const central = await input.current(input.accessToken);
  if (central.kind !== "ok") return { kind: "deny", notice: noticeForCentral(central) };
  const serverNow = central.serverTime ?? input.now;
  if ((central.maxExpiresAt !== null && serverNow >= central.maxExpiresAt) || (central.expiresAt !== null && serverNow >= central.expiresAt)) {
    return { kind: "deny", notice: "session_expired" };
  }
  const match = await input.lookup({
    accountId: central.accountId,
    issuer: input.issuer,
    subject: input.subject,
    displayName: central.displayName,
  });
  if (match.kind !== "matched") return { kind: "deny", notice: match.kind === "store" ? "store" : match.kind === "conflict" ? "conflict" : "unregistered" };
  if (match.next.status !== "active") return { kind: "deny", notice: "stopped" };
  return {
    kind: "allow",
    user: match.next,
    session: {
      v: 1,
      accessToken: input.accessToken,
      refreshToken: input.refreshToken,
      idToken: input.idToken,
      accountId: central.accountId,
      issuer: input.issuer,
      subject: input.subject,
      accessExpiresAt: input.accessExpiresAt,
      maxExpiresAt: central.maxExpiresAt,
      serverOffsetMs: central.serverTime === null ? 0 : central.serverTime - input.now,
      lastActivityAt: null,
      csrf: input.csrf,
    },
  };
}

/**
 * 중앙 로그아웃은 등록된 복귀 주소만 붙인다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 임의 return URL을 받지 않음
 */
export function buildCentralLogout(endpoint: string | null, registeredLogoutUri: string, idToken: string | null, clientId: string): string | null {
  if (!endpoint || registeredLogoutUri !== registeredService.logoutUri) return null;
  const url = new URL(endpoint);
  url.searchParams.set("post_logout_redirect_uri", registeredLogoutUri);
  url.searchParams.set("client_id", clientId);
  if (idToken) url.searchParams.set("id_token_hint", idToken);
  return url.toString();
}

/**
 * 토큰 교환에 쓸 콜백 주소는 등록된 출처를 유지한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 내부 호스트로 redirect_uri가 바뀌지 않게 함
 */
export function registeredCallbackUrl(requestUrl: string): URL {
  const incoming = new URL(requestUrl);
  const callback = new URL(registeredService.redirectUri);
  callback.search = incoming.search;
  return callback;
}

/**
 * 같은 출처의 상대 경로만 남긴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 로그인 후 이동 경로 제한
 */
export function safeNextPath(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\") || value.includes("://")) return "/";
  if (value.startsWith("/auth/continue") || value.startsWith("/auth/callback") || value.startsWith("/auth/login")) return "/";
  return value;
}

/**
 * 쿠키 수명을 중앙 최대 시각에 맞춘다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 최대 만료보다 길게 쿠키를 두지 않음
 */
export function sessionCookieMaxAge(maxExpiresAt: number | null, now: number): number | undefined {
  if (maxExpiresAt === null) return undefined;
  return Math.max(1, Math.floor((maxExpiresAt - now) / 1000));
}

/**
 * 화면과 주소에 보여줄 안내 문장이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 인증 실패 사유를 구분
 * 2026-12-14 | 로컬 연결 안내를 제거 | 사용자 관리 화면이 없음
 */
export function noticeText(code: NoticeCode): string {
  const text: Record<NoticeCode, string> = {
    callback_rejected: "로그인 검증에 실패했습니다.",
    session_start_failed: "중앙 세션 시작에 실패했습니다. 로그인 완료 상태를 만들지 않았습니다.",
    central_unavailable: "중앙 인증에 연결하지 못했습니다. 로그인된 것으로 처리하지 않았습니다.",
    unregistered: "이 설치본에 연결된 계정이 아닙니다.",
    stopped: "이 서비스 이용이 중지된 계정입니다.",
    conflict: "서로 다른 식별자를 자동으로 합치지 않았습니다.",
    store: "사용자 정보를 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.",
    membership_required: "정회원 승인을 기다리는 중입니다. 업무 화면은 열리지 않습니다.",
    account_dormant: "휴면 계정입니다. 본인 재인증이 필요합니다.",
    user_suspended: "중앙 계정 정지로 접근할 수 없습니다.",
    session_expired: "로그인이 끝났습니다.",
    reauthenticate: "중앙에서 다시 인증해야 합니다. 로그인 화면만 다시 여는 것으로는 끝나지 않습니다.",
    end_failed: "서비스 로그아웃을 확인하지 못했습니다. 로컬 세션은 유지했습니다.",
    handoff_mismatch: "이 브라우저의 중앙 로그인과 서비스 세션이 달라 종료하지 않았습니다. 로컬 세션은 유지했습니다.",
    forbidden: "중앙에서 이 서비스 접근을 거부했습니다.",
    config: "운영 인증 설정이 없으면 들어갈 수 없습니다.",
  };
  return text[code];
}

const noticeCodes: NoticeCode[] = [
  "callback_rejected",
  "session_start_failed",
  "central_unavailable",
  "unregistered",
  "stopped",
  "conflict",
  "store",
  "membership_required",
  "account_dormant",
  "user_suspended",
  "session_expired",
  "reauthenticate",
  "end_failed",
  "handoff_mismatch",
  "forbidden",
  "config",
];

/**
 * 허용된 안내 코드만 주소에 남긴다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 안내 코드 이외의 주소 값 제거
 */
export function allowNotice(value: string | null): NoticeCode | null {
  if (!value) return null;
  return noticeCodes.includes(value as NoticeCode) ? (value as NoticeCode) : null;
}

function filled(value: string | undefined): string | undefined {
  const text = value?.trim();
  return text ? text : undefined;
}

function trimSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value;
}

function parseTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isNaN(time) ? null : time;
}

/**
 * 표시 이름이 있을 때만 고른다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 빈 프로필로 기존 이름을 지우지 않음
 */
export function centralDisplayName(account: { displayName?: string | null; nickname?: string | null }): string | undefined {
  const name = account.displayName?.trim() || account.nickname?.trim();
  return name || undefined;
}

function nextProfile(user: StoredUser, claim: MatchClaim): StoredUser {
  return {
    ...user,
    issuer: user.issuer,
    subject: claim.subject,
    directoryId: user.directoryId ?? claim.accountId,
    displayName: claim.displayName?.trim() ? claim.displayName.trim() : user.displayName,
  };
}

function noticeForCentral(central: CentralResult): NoticeCode {
  if (central.kind === "expired") return central.reauthenticate ? "reauthenticate" : "session_expired";
  if (central.kind === "token_rejected") return "reauthenticate";
  if (central.kind === "unavailable" || central.kind === "ok") return "central_unavailable";
  return central.kind;
}

function withCentralTimes(session: LocalSession, now: number, central: CentralResult): LocalSession {
  if (central.kind !== "ok") return session;
  return {
    ...session,
    maxExpiresAt: central.maxExpiresAt ?? session.maxExpiresAt,
    serverOffsetMs: central.serverTime === null ? session.serverOffsetMs : central.serverTime - now,
  };
}

async function settleCentral(
  session: LocalSession,
  now: number,
  central: CentralResult,
  lookup: (claim: MatchClaim) => Promise<LookupResult>,
): Promise<{ kind: "allow"; user: StoredUser; centralAdmin: CentralAdmin } | { kind: "refresh" } | { kind: "deny"; notice: NoticeCode; clear: boolean }> {
  if (central.kind === "token_rejected") return { kind: "refresh" };
  if (central.kind !== "ok") {
    const notice = noticeForCentral(central);
    const clear = notice !== "central_unavailable" && notice !== "reauthenticate";
    return { kind: "deny", notice, clear };
  }
  const serverNow = central.serverTime ?? now;
  if ((central.maxExpiresAt !== null && serverNow >= central.maxExpiresAt) || (central.expiresAt !== null && serverNow >= central.expiresAt)) {
    return { kind: "deny", notice: "session_expired", clear: true };
  }
  if (central.accountId !== session.accountId) return { kind: "deny", notice: "callback_rejected", clear: true };
  const match = await lookup({
    accountId: central.accountId,
    issuer: session.issuer,
    subject: session.subject,
    displayName: central.displayName,
  });
  if (match.kind === "store") return { kind: "deny", notice: "store", clear: false };
  if (match.kind === "conflict") return { kind: "deny", notice: "conflict", clear: true };
  if (match.kind === "unregistered") return { kind: "deny", notice: "unregistered", clear: true };
  if (match.next.status !== "active") return { kind: "deny", notice: "stopped", clear: true };
  return {
    kind: "allow",
    user: match.next,
    centralAdmin: centralAdminGate({ serviceRole: central.serviceRole, adminMfaRequired: central.adminMfaRequired }),
  };
}

async function refreshOnce(
  input: {
    now: number;
    refresh: (refreshToken: string) => Promise<{ accessToken: string; refreshToken: string | null; accessExpiresAt: number } | null>;
  },
  session: LocalSession,
): Promise<LocalSession | null> {
  if (!mayRefreshAccessToken({
    sessionEnded: false,
    maximumReached: maximumBlock(session, input.now + session.serverOffsetMs),
    hasRefreshToken: Boolean(session.refreshToken),
  }) || !session.refreshToken) {
    return null;
  }
  const next = await input.refresh(session.refreshToken);
  if (!next || next.accessExpiresAt <= input.now) return null;
  return {
    ...session,
    accessToken: next.accessToken,
    refreshToken: next.refreshToken ?? session.refreshToken,
    accessExpiresAt: next.accessExpiresAt,
  };
}
