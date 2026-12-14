import { allowNotice } from "@/domain/sso";
import { OIDC_COOKIE, SESSION_COOKIE, cookieSecure } from "@/server/http-cookie";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * 끝난 로컬 세션 쿠키를 지우고 안내 화면으로 보낸다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 만료된 세션 쿠키 제거
 */
export async function GET(request: Request) {
  const notice = allowNotice(new URL(request.url).searchParams.get("notice")) ?? "session_expired";
  const response = NextResponse.redirect(new URL(`/?notice=${notice}`, request.url));
  const cleared = { httpOnly: true, sameSite: "lax" as const, secure: cookieSecure(request), path: "/", maxAge: 0 };
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set(OIDC_COOKIE, "", cleared);
  return response;
}
