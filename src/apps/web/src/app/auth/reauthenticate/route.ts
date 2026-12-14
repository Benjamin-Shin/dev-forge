import { isLocalSession, readSsoConfig } from "@/domain/sso";
import { csrfMatches, openJson } from "@/server/cookie-box";
import { startCentralHandoff } from "@/server/handoff";
import { OIDC_COOKIE, SESSION_COOKIE, cookieSecure } from "@/server/http-cookie";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * 만료된 중앙 세션을 재인증 핸드오프로 보낸다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | OIDC 재시작만으로 재인증 완료로 보지 않음
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const presented = String(form.get("csrf") ?? "");
  const sso = readSsoConfig(process.env);
  if (!sso.ok) return NextResponse.redirect(new URL("/?notice=config", request.url), 303);
  const jar = await cookies();
  const opened = openJson<unknown>(jar.get(SESSION_COOKIE)?.value ?? "", sso.config.authSecret);
  if (!isLocalSession(opened) || !csrfMatches(opened.csrf, presented)) {
    return NextResponse.redirect(new URL("/?notice=reauthenticate", request.url), 303);
  }
  const handoff = await startCentralHandoff(sso.config, opened, "reauthenticate");
  if (handoff.kind === "mismatch") {
    return NextResponse.redirect(new URL("/?notice=handoff_mismatch", request.url), 303);
  }
  if (handoff.kind !== "redirect") {
    return NextResponse.redirect(new URL("/?notice=reauthenticate&central=unconfirmed", request.url), 303);
  }
  const response = NextResponse.redirect(handoff.handoffUrl, 303);
  const cleared = { httpOnly: true, sameSite: "lax" as const, secure: cookieSecure(request), path: "/", maxAge: 0 };
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set(OIDC_COOKIE, "", cleared);
  return response;
}
