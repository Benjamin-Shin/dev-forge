import { isLocalSession, readSsoConfig } from "@/domain/sso";
import { csrfMatches, openJson } from "@/server/cookie-box";
import { enjoyCall } from "@/server/enjoy-api";
import { startCentralHandoff } from "@/server/handoff";
import { OIDC_COOKIE, SESSION_COOKIE, cookieSecure } from "@/server/http-cookie";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * 서비스 로그아웃과 Enjoy ID 전체 로그아웃을 나눈다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 로컬 세션을 지우고 등록된 종료 주소만 사용
 * 2026-12-14 | 중앙 로그아웃을 핸드오프로 변경 | end_session_endpoint 없이 handoffUrl로 이동
 */
export async function POST(request: Request) {
  const form = await request.formData();
  const scope = form.get("scope") === "central" ? "central" : "service";
  const presented = String(form.get("csrf") ?? "");
  const sso = readSsoConfig(process.env);
  const jar = await cookies();
  if (sso.ok) {
    const opened = openJson<unknown>(jar.get(SESSION_COOKIE)?.value ?? "", sso.config.authSecret);
    if (isLocalSession(opened)) {
      if (!csrfMatches(opened.csrf, presented)) return NextResponse.json({ error: "csrf" }, { status: 403 });
      if (scope === "service") {
        const ended = await enjoyCall({
          apiUrl: sso.config.apiUrl,
          path: "session/end",
          method: "POST",
          accessToken: opened.accessToken,
          body: {},
        });
        if (ended.status < 200 || ended.status >= 300) {
          return NextResponse.redirect(new URL("/?notice=end_failed", request.url), 303);
        }
        return clearLocal(request, "/");
      }
      const handoff = await startCentralHandoff(sso.config, opened, "logout");
      if (handoff.kind === "mismatch") return NextResponse.redirect(new URL("/?notice=handoff_mismatch", request.url), 303);
      if (handoff.kind !== "redirect") return NextResponse.redirect(new URL("/?central=unconfirmed", request.url), 303);
      return clearLocal(request, handoff.handoffUrl);
    }
  }
  if (jar.get("devforge_fake")?.value === "user") {
    if (!csrfMatches("local", presented)) return NextResponse.json({ error: "csrf" }, { status: 403 });
    return clearLocal(request, scope === "central" ? "/?central=unconfirmed" : "/");
  }
  return NextResponse.redirect(new URL(scope === "central" ? "/?central=unconfirmed" : "/", request.url), 303);
}

function clearLocal(request: Request, location: string) {
  const absolute = location.startsWith("https://") ? location : new URL(location, request.url);
  const response = NextResponse.redirect(absolute, 303);
  const cleared = { httpOnly: true, sameSite: "lax" as const, secure: cookieSecure(request), path: "/", maxAge: 0 };
  response.cookies.set(SESSION_COOKIE, "", cleared);
  response.cookies.set(OIDC_COOKIE, "", cleared);
  response.cookies.set("devforge_fake", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return response;
}
