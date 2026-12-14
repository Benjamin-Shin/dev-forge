import {
  classifyCentralResponse,
  finishLogin,
  idTokenAccepted,
  isOidcTxn,
  maySetLoginCookie,
  readSsoConfig,
  type NoticeCode,
} from "@/domain/sso";
import { newCsrf, openJson } from "@/server/cookie-box";
import { enjoyCall } from "@/server/enjoy-api";
import { OIDC_COOKIE, SESSION_COOKIE, cookieSecure, sealSession, sessionCookieOptions } from "@/server/http-cookie";
import { exchangeCode } from "@/server/oidc";
import { loadAccess, lookupFromAccess } from "@/server/users";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * 등록된 콜백에서 토큰을 검증하고 중앙 세션 뒤에 로그인 쿠키를 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | session/start 성공 전 로그인 쿠키 금지
 */
export async function GET(request: Request) {
  const sso = readSsoConfig(process.env);
  if (!sso.ok) return NextResponse.redirect(new URL("/?notice=config", request.url));
  const jar = await cookies();
  const txn = openJson<unknown>(jar.get(OIDC_COOKIE)?.value ?? "", sso.config.authSecret);
  if (!isOidcTxn(txn)) return fail(request, "callback_rejected");
  const incoming = new URL(request.url);
  if (incoming.searchParams.get("error")) return fail(request, "callback_rejected");
  const exchanged = await exchangeCode(sso.config, request.url, txn).catch(() => null);
  if (!exchanged) return fail(request, "callback_rejected");
  const accepted = idTokenAccepted(
    { issuer: sso.config.issuer, clientId: sso.config.clientId },
    exchanged.claims,
    Math.floor(Date.now() / 1000),
  );
  const code = incoming.searchParams.get("code") ?? "";
  const result = await finishLogin({
    oidcOk: accepted,
    now: Date.now(),
    csrf: newCsrf(),
    issuer: exchanged.claims.iss ?? "",
    subject: exchanged.claims.sub ?? "",
    accessToken: exchanged.accessToken,
    refreshToken: exchanged.refreshToken,
    idToken: exchanged.idToken,
    accessExpiresAt: exchanged.accessExpiresAt,
    start: async () => {
      const started = await enjoyCall({
        apiUrl: sso.config.apiUrl,
        path: "session/start",
        method: "POST",
        accessToken: exchanged.accessToken,
        body: { code },
      });
      return started.status >= 200 && started.status < 300;
    },
    current: async (token) => {
      const response = await enjoyCall({
        apiUrl: sso.config.apiUrl,
        path: "session/current",
        method: "GET",
        accessToken: token,
      });
      return classifyCentralResponse(response.status, response.body);
    },
    lookup: async (claim) => lookupFromAccess(await loadAccess(claim)),
  });
  if (!maySetLoginCookie(result) || result.kind !== "allow") {
    return fail(request, result.kind === "deny" ? result.notice : "callback_rejected");
  }
  const seal = sealSession(result.session, sso.config.authSecret);
  if (!seal) return fail(request, "store");
  const response = NextResponse.redirect(new URL("/", request.url));
  clearOidc(response, request);
  response.cookies.set(SESSION_COOKIE, seal, sessionCookieOptions(request, result.session.maxExpiresAt, Date.now()));
  return response;
}

function fail(request: Request, notice: NoticeCode) {
  const response = NextResponse.redirect(new URL(`/?notice=${notice}`, request.url));
  clearOidc(response, request);
  return response;
}

function clearOidc(response: NextResponse, request: Request) {
  response.cookies.set(OIDC_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(request),
    path: "/",
    maxAge: 0,
  });
}
