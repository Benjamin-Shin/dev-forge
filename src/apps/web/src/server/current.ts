import { cache } from "react";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { type AccessUser, type ProjectClassification } from "@/domain/access";
import { type WorkingRule } from "@/domain/memory";
import { sampleAdminLoginAllowed, type SessionConfig } from "@/domain/identity";
import {
  classifyCentralResponse,
  guardSession,
  inspectSession,
  isLocalSession,
  readSsoConfig,
  type CentralAdmin,
  shouldReportActivity,
  touchActivity,
  type LocalSession,
  type NoticeCode,
  type SsoConfig,
} from "@/domain/sso";
import { enjoyCall } from "@/server/enjoy-api";
import { openJson } from "@/server/cookie-box";
import { SESSION_COOKIE, sealSession, sessionCookieOptions } from "@/server/http-cookie";
import { refreshAccessToken } from "@/server/oidc";
import { loadAccess, lookupFromAccess, type AccessLoad } from "@/server/users";

export type AppState = {
  user: (AccessUser & { displayName: string }) | null;
  projects: { id: string; name: string; classification: ProjectClassification }[];
  messages: { id: string; body: string; role: string }[];
  designBody: string;
  folder: string;
  queueMode: "sequential" | "parallel";
  evolutionMode: "off" | "observe" | "experiment";
  workingRules: WorkingRule[];
  csrf: string | null;
  centralAdmin: CentralAdmin;
  notice: NoticeCode | null;
  refresh: boolean;
  clear: boolean;
};

const seedProjects = [
  { id: "alpha", name: "알파", classification: "personal" as const },
  { id: "beta", name: "베타", classification: "company" as const },
];

/**
 * 프로세스 환경으로 개발용 가짜 로그인 가능 여부를 본다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 기존 개발 세션 설정을 유지
 */
export function configFromEnv(): SessionConfig {
  return {
    nodeEnv: process.env.NODE_ENV === "production" ? "production" : "development",
    issuer: process.env.ENJOY_SSO_ISSUER ?? process.env.ENJOYID_ISSUER,
    clientId: process.env.ENJOY_SSO_WEB_CLIENT_ID ?? process.env.ENJOYID_CLIENT_ID,
    clientSecret: process.env.ENJOY_SSO_WEB_CLIENT_SECRET ?? process.env.ENJOYID_CLIENT_SECRET,
    allowFakeAuth: process.env.ALLOW_FAKE_AUTH === "1",
  };
}

/**
 * 인증된 세션의 현재 사용자를 반환한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 중앙 세션, 등록, 활성 상태, 저장소 권한 확인
 */
export async function getCurrentUser(): Promise<AppState["user"]> {
  const state = await currentState();
  if (!state.user || state.user.status !== "active") return null;
  return state.user;
}

/**
 * 페이지에 보여줄 현재 사용자와 프로젝트다.
 *
 * @history
 * 2026-12-14 | 중앙 세션 검사 추가 | 렌더 중에는 access token을 갱신하지 않음
 */
async function loadCurrentState(): Promise<AppState> {
  const sso = readSsoConfig(process.env);
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (raw && sso.ok) {
    const opened = openJson<unknown>(raw, sso.config.authSecret);
    if (!isLocalSession(opened)) return guest("callback_rejected", false, true);
    return inspectPage(opened, sso.config);
  }
  return fakeState(jar.get("devforge_fake")?.value);
}

export const currentState = cache(loadCurrentState);

/**
 * API에서 중앙 세션을 확인하고 필요하면 토큰을 한 번 갱신한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 사용자 동작과 백그라운드 조회의 활동 보고를 구분
 */
export async function apiSession(request: Request, activity: boolean): Promise<
  | { ok: true; state: AppState; seal: string | null; maxExpiresAt: number | null }
  | { ok: false; response: NextResponse }
> {
  const sso = readSsoConfig(process.env);
  const jar = await cookies();
  if (!sso.ok) {
    const state = fakeState(jar.get("devforge_fake")?.value);
    if (state.user) return { ok: true, state, seal: null, maxExpiresAt: null };
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) {
    const state = fakeState(jar.get("devforge_fake")?.value);
    if (state.user) return { ok: true, state, seal: null, maxExpiresAt: null };
    return { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) };
  }
  const opened = openJson<unknown>(raw, sso.config.authSecret);
  if (!isLocalSession(opened)) return { ok: false, response: deny(request, "callback_rejected", true) };
  const bag: { access: AccessLoad | null } = { access: null };
  const guarded = await guardSession({
    now: Date.now(),
    session: opened,
    current: (token) => callCurrent(sso.config.apiUrl, token),
    refresh: (token) => refreshAccessToken(sso.config, token).catch(() => null),
    lookup: async (claim) => {
      bag.access = await loadAccess(claim);
      return lookupFromAccess(bag.access);
    },
  });
  if (guarded.kind === "deny") return { ok: false, response: deny(request, guarded.notice, guarded.clear) };
  let session = guarded.session;
  if (activity && shouldReportActivity("user", session.lastActivityAt, Date.now())) {
    const reported = await enjoyCall({
      apiUrl: sso.config.apiUrl,
      path: "session/activity",
      method: "POST",
      accessToken: session.accessToken,
      body: {},
    });
    if (reported.status >= 200 && reported.status < 300) session = touchActivity(session, Date.now());
  }
  if (!bag.access || bag.access.kind !== "ready") return { ok: false, response: deny(request, "store", false) };
  const changed = session.accessToken !== opened.accessToken || session.refreshToken !== opened.refreshToken || session.lastActivityAt !== opened.lastActivityAt;
  const seal = changed ? sealSession(session, sso.config.authSecret) : null;
  if (changed && !seal) return { ok: false, response: deny(request, "store", true) };
  return { ok: true, state: readyState(bag.access, session.csrf, guarded.centralAdmin), seal, maxExpiresAt: session.maxExpiresAt };
}

/**
 * 응답에 갱신된 세션 쿠키를 붙인다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 갱신된 토큰을 HttpOnly 쿠키로 교체
 */
export function attachSession(response: NextResponse, request: Request, gate: { seal: string | null; maxExpiresAt: number | null }): NextResponse {
  if (!gate.seal) return response;
  response.cookies.set(SESSION_COOKIE, gate.seal, sessionCookieOptions(request, gate.maxExpiresAt, Date.now()));
  return response;
}

async function inspectPage(session: LocalSession, config: SsoConfig): Promise<AppState> {
  const bag: { access: AccessLoad | null } = { access: null };
  const inspected = await inspectSession({
    now: Date.now(),
    session,
    current: (token) => callCurrent(config.apiUrl, token),
    lookup: async (claim) => {
      bag.access = await loadAccess(claim);
      return lookupFromAccess(bag.access);
    },
  });
  if (inspected.kind === "refresh") return guest(null, true, false);
  if (inspected.kind === "deny") return guest(inspected.notice, false, inspected.clear, inspected.notice === "reauthenticate" ? session.csrf : null);
  if (!bag.access || bag.access.kind !== "ready") return guest("store", false, false);
  return readyState(bag.access, session.csrf, inspected.centralAdmin);
}

async function callCurrent(apiUrl: string, token: string) {
  const response = await enjoyCall({ apiUrl, path: "session/current", method: "GET", accessToken: token });
  return classifyCentralResponse(response.status, response.body);
}

function readyState(access: Extract<AccessLoad, { kind: "ready" }>, csrf: string, centralAdmin: CentralAdmin): AppState {
  return {
    user: { id: access.user.id, role: access.user.role, status: access.user.status, displayName: access.user.displayName, directoryId: access.user.directoryId },
    centralAdmin,
    projects: access.projects,
    messages: [],
    designBody: access.designBody,
    folder: access.folder,
    queueMode: access.queueMode,
    evolutionMode: access.evolutionMode,
    workingRules: [],
    csrf,
    notice: null,
    refresh: false,
    clear: false,
  };
}

function fakeState(fake: string | undefined): AppState {
  const allowFake = sampleAdminLoginAllowed(configFromEnv()) && fake === "user";
  if (!allowFake) return guest(null, false, false);
  return {
    user: { id: "local-user", role: "USER", status: "active", displayName: "로컬 확인", directoryId: null },
    projects: seedProjects,
    messages: [{ id: "m1", role: "user", body: "이 프로젝트의 목록 화면을 검토해 주세요." }],
    designBody: "- 목록 테이블은 페이지네이션을 쓴다",
    folder: "",
    queueMode: "sequential",
    evolutionMode: "off",
    workingRules: [],
    csrf: "local",
    centralAdmin: "unavailable",
    notice: null,
    refresh: false,
    clear: false,
  };
}

function guest(notice: NoticeCode | null, refresh: boolean, clear: boolean, csrf: string | null = null): AppState {
  return {
    user: null,
    projects: [],
    messages: [],
    designBody: "",
    folder: "",
    queueMode: "sequential",
    evolutionMode: "off",
    workingRules: [],
    csrf,
    centralAdmin: "unavailable",
    notice,
    refresh,
    clear,
  };
}

function deny(request: Request, notice: NoticeCode, clear: boolean): NextResponse {
  const response = NextResponse.json({ error: "unauthorized", notice }, { status: 401 });
  if (clear) {
    response.cookies.set(SESSION_COOKIE, "", { ...sessionCookieOptions(request, null, Date.now()), maxAge: 0 });
  }
  return response;
}
