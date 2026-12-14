import { createCipheriv, createDecipheriv, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";

const salt = Buffer.from("devforge-sso-v1");
const info = Buffer.from("cookie");

/**
 * 쿠키 값을 AES-GCM으로 봉인한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 토큰을 브라우저에서 읽지 못하게 함
 */
export function sealJson(value: unknown, secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1.${Buffer.concat([iv, tag, body]).toString("base64url")}`;
}

/**
 * 봉인된 쿠키를 연다. 키가 다르면 null이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션 쿠키 복호
 */
export function openJson<T>(sealed: string, secret: string): T | null {
  try {
    if (!sealed.startsWith("v1.")) return null;
    const raw = Buffer.from(sealed.slice(3), "base64url");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const body = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
    decipher.setAuthTag(tag);
    const text = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

/**
 * 로그아웃 폼의 CSRF 값을 비교한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 로그아웃 요청의 CSRF 확인
 */
export function csrfMatches(expected: string, presented: string): boolean {
  const left = Buffer.from(expected);
  const right = Buffer.from(presented);
  if (left.length === 0 || left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

/**
 * 로그인 폼에 넣을 CSRF 값을 만든다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 세션별 로그아웃 토큰
 */
export function newCsrf(): string {
  return randomBytes(32).toString("base64url");
}

function deriveKey(secret: string): Buffer {
  return Buffer.from(hkdfSync("sha256", secret, salt, info, 32));
}
