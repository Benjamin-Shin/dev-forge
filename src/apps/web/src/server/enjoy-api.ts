import { enjoyApiUrl } from "@/domain/sso";

export type EnjoyPath = "session/start" | "session/current" | "session/activity" | "session/end" | "session/handoff" | "session/admin-mfa/start";

/**
 * 사용자 access token으로 Enjoy 세션 API를 호출한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | Client Secret 없이 Bearer 세션 API 호출
 * 2026-12-14 | 핸드오프와 관리자 OTP 경로 | 사용자 access token만 사용
 */
export async function enjoyCall(input: {
  apiUrl: string;
  path: EnjoyPath;
  method: "GET" | "POST";
  accessToken: string;
  body?: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<{ status: number; body: unknown }> {
  const fetchImpl = input.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(enjoyApiUrl(input.apiUrl, input.path), {
      method: input.method,
      headers: {
        Authorization: `Bearer ${input.accessToken}`,
        Accept: "application/json",
        ...(input.body ? { "Content-Type": "application/json" } : {}),
      },
      body: input.body ? JSON.stringify(input.body) : undefined,
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    const text = await response.text();
    return { status: response.status, body: text ? parseJson(text) : null };
  } catch {
    return { status: 0, body: null };
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
