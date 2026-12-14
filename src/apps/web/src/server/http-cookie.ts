import { sessionCookieMaxAge, type LocalSession } from "@/domain/sso";
import { sealJson } from "@/server/cookie-box";

export const SESSION_COOKIE = "devforge_session";
export const OIDC_COOKIE = "devforge_oidc";

/**
 * 운영은 Secure 쿠키만 쓰고 로컬 http는 개발 세션을 유지한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 쿠키의 Secure 여부
 */
export function cookieSecure(request?: Request): boolean {
  if (process.env.NODE_ENV === "production") return true;
  if (!request) return false;
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0]?.trim() === "https";
  return new URL(request.url).protocol === "https:";
}

/**
 * HttpOnly 세션 쿠키 옵션을 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | SameSite Lax와 중앙 최대 수명
 */
export function sessionCookieOptions(request: Request | undefined, maxExpiresAt: number | null, now: number) {
  const maxAge = sessionCookieMaxAge(maxExpiresAt, now);
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: cookieSecure(request),
    path: "/",
    ...(maxAge === undefined ? {} : { maxAge }),
  };
}

/**
 * 세션을 봉인한다. 쿠키 한도를 넘으면 ID 토큰을 빼고, 그래도 넘으면 null이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 토큰 쿠키 크기 제한
 */
export function sealSession(session: LocalSession, secret: string): string | null {
  let sealed = sealJson(session, secret);
  if (sealed.length > 3500) sealed = sealJson({ ...session, idToken: null }, secret);
  return sealed.length > 3500 ? null : sealed;
}
