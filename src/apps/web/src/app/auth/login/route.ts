import { readSsoConfig } from "@/domain/sso";
import { sealJson } from "@/server/cookie-box";
import { OIDC_COOKIE, cookieSecure } from "@/server/http-cookie";
import { createLoginRedirect } from "@/server/oidc";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Enjoy ID 인가 요청을 시작한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 등록된 콜백과 PKCE 로그인 시작
 */
export async function GET(request: Request) {
  const sso = readSsoConfig(process.env);
  if (!sso.ok) return NextResponse.redirect(new URL("/?notice=config", request.url));
  const reauthenticate = new URL(request.url).searchParams.get("reauth") === "1";
  try {
    const started = await createLoginRedirect(sso.config, reauthenticate);
    const response = NextResponse.redirect(started.url);
    response.cookies.set(OIDC_COOKIE, sealJson(started.txn, sso.config.authSecret), {
      httpOnly: true,
      sameSite: "lax",
      secure: cookieSecure(request),
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch {
    return NextResponse.redirect(new URL("/?notice=central_unavailable", request.url));
  }
}
