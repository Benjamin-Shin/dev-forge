import {
  adminMfaBody,
  classifyCentralResponse,
  handoffBody,
  maximumBlock,
  mayRefreshForHandoff,
  readAdminMfaResult,
  readHandoffResult,
  type LocalSession,
  type SsoConfig,
} from "@/domain/sso";
import { enjoyCall } from "@/server/enjoy-api";
import { refreshAccessToken } from "@/server/oidc";

/**
 * 핸드오프에 쓸 access token이다. 갱신 결과는 업무 세션으로 저장하지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 끝난 서비스 세션은 갱신하지 않음
 */
export async function tokenForHandoff(config: SsoConfig, session: LocalSession): Promise<string | null> {
  const probed = await enjoyCall({
    apiUrl: config.apiUrl,
    path: "session/current",
    method: "GET",
    accessToken: session.accessToken,
  });
  const central = classifyCentralResponse(probed.status, probed.body);
  const sessionEnded = central.kind === "expired";
  const accessTokenExpired = Date.now() >= session.accessExpiresAt || central.kind === "token_rejected";
  if (!mayRefreshForHandoff({
    accessTokenExpired,
    sessionEnded,
    maximumReached: maximumBlock(session, Date.now() + session.serverOffsetMs),
    hasRefreshToken: Boolean(session.refreshToken),
  }) || !session.refreshToken) {
    return session.accessToken;
  }
  const refreshed = await refreshAccessToken(config, session.refreshToken).catch(() => null);
  return refreshed?.accessToken ?? null;
}

/**
 * 중앙 로그아웃 또는 재인증 핸드오프 주소를 받는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | handoffUrl은 브라우저만 연다
 * 2026-12-14 | 다른 브라우저 로그인 구분 | 403은 종료 완료로 보지 않음
 */
export async function startCentralHandoff(
  config: SsoConfig,
  session: LocalSession,
  intent: "logout" | "reauthenticate",
): Promise<{ kind: "redirect"; handoffUrl: string } | { kind: "mismatch" } | { kind: "failed" }> {
  const token = await tokenForHandoff(config, session);
  if (!token) return { kind: "failed" };
  const response = await enjoyCall({
    apiUrl: config.apiUrl,
    path: "session/handoff",
    method: "POST",
    accessToken: token,
    body: handoffBody(intent),
  });
  const result = readHandoffResult(response.status, response.body);
  if (result.kind === "redirect" || result.kind === "mismatch") return result;
  return { kind: "failed" };
}

/**
 * 관리자 OTP가 필요하면 브라우저 이동 주소를 받는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 로컬 역할로 OTP를 건너뛰지 않음
 */
export async function startAdminMfa(config: SsoConfig, session: LocalSession): Promise<{ kind: "redirect"; handoffUrl: string } | { kind: "recheck" } | { kind: "failed" }> {
  const token = await tokenForHandoff(config, session);
  if (!token) return { kind: "failed" };
  const response = await enjoyCall({
    apiUrl: config.apiUrl,
    path: "session/admin-mfa/start",
    method: "POST",
    accessToken: token,
    body: adminMfaBody(),
  });
  const result = readAdminMfaResult(response.status, response.body);
  if (result.kind === "recheck") return { kind: "recheck" };
  return result.kind === "redirect" ? result : { kind: "failed" };
}
