import { classifyCentralResponse, guardSession, isLocalSession, readSsoConfig, safeNextPath, type NoticeCode } from "@/domain/sso";
import { openJson } from "@/server/cookie-box";
import { enjoyCall } from "@/server/enjoy-api";
import { SESSION_COOKIE, cookieSecure, sealSession, sessionCookieOptions } from "@/server/http-cookie";
import { refreshAccessToken } from "@/server/oidc";
import { loadAccess, lookupFromAccess, type AccessLoad } from "@/server/users";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * 만료된 access token을 확인한 뒤 쿠키를 교체한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 페이지 이동 전에 세션 갱신
 */
export async function GET(request: Request) {
  const sso = readSsoConfig(process.env);
  const next = safeNextPath(new URL(request.url).searchParams.get("next"));
  if (!sso.ok) return NextResponse.redirect(new URL("/?notice=config", request.url));
  const jar = await cookies();
  const opened = openJson<unknown>(jar.get(SESSION_COOKIE)?.value ?? "", sso.config.authSecret);
  if (!isLocalSession(opened)) return clearTo(request, "callback_rejected");
  const bag: { access: AccessLoad | null } = { access: null };
  const guarded = await guardSession({
    now: Date.now(),
    session: opened,
    current: async (token) => {
      const response = await enjoyCall({ apiUrl: sso.config.apiUrl, path: "session/current", method: "GET", accessToken: token });
      return classifyCentralResponse(response.status, response.body);
    },
    refresh: (token) => refreshAccessToken(sso.config, token).catch(() => null),
    lookup: async (claim) => {
      bag.access = await loadAccess(claim);
      return lookupFromAccess(bag.access);
    },
  });
  if (guarded.kind === "deny" && !guarded.clear) {
    return NextResponse.redirect(new URL(`/?notice=${guarded.notice}`, request.url));
  }
  if (guarded.kind !== "allow" || bag.access?.kind !== "ready") {
    return clearTo(request, guarded.kind === "deny" ? guarded.notice : "store");
  }
  const seal = sealSession(guarded.session, sso.config.authSecret);
  if (!seal) return clearTo(request, "store");
  const response = NextResponse.redirect(new URL(next, request.url));
  response.cookies.set(SESSION_COOKIE, seal, sessionCookieOptions(request, guarded.session.maxExpiresAt, Date.now()));
  return response;
}

function clearTo(request: Request, notice: NoticeCode) {
  const response = NextResponse.redirect(new URL(`/auth/expired?notice=${notice}`, request.url));
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: cookieSecure(request),
    path: "/",
    maxAge: 0,
  });
  return response;
}
