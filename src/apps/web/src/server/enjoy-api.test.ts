import { describe, expect, it } from "vitest";
import { enjoyCall } from "@/server/enjoy-api";

describe("Enjoy 세션 API", () => {
  it("인가 코드와 Bearer만 보내고 클라이언트 시각은 넣지 않는다", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const fetchImpl: typeof fetch = async (input, init) => {
      seen.push({ url: String(input), init: init ?? {} });
      return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
    };
    await enjoyCall({
      apiUrl: "https://api.enjoydev.net/v1",
      path: "session/start",
      method: "POST",
      accessToken: "access-token",
      body: { code: "auth-code" },
      fetchImpl,
    });
    await enjoyCall({
      apiUrl: "https://api.enjoydev.net/v1",
      path: "session/activity",
      method: "POST",
      accessToken: "access-token",
      body: {},
      fetchImpl,
    });
    const start = seen[0]?.init ?? {};
    const activity = seen[1]?.init ?? {};
    expect(seen[0]?.url).toBe("https://api.enjoydev.net/v1/session/start");
    expect((start.headers as Record<string, string>).Authorization).toBe("Bearer access-token");
    expect(JSON.stringify(start.headers)).not.toContain("Basic");
    expect(start.body).toBe(JSON.stringify({ code: "auth-code" }));
    expect(activity.body).toBe("{}");
    expect(String(activity.body)).not.toContain("clientTime");
  });
});
