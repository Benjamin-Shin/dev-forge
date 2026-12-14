import { describe, expect, it } from "vitest";
import { csrfMatches, openJson, sealJson } from "@/server/cookie-box";

describe("세션 쿠키 봉인", () => {
  it("암호문은 토큰 원문을 담지 않고 다른 키로는 열리지 않는다", () => {
    const sealed = sealJson({ accessToken: "super-token-value" }, "test-key");
    expect(sealed.includes("super-token-value")).toBe(false);
    expect(openJson(sealed, "test-key")).toEqual({ accessToken: "super-token-value" });
    expect(openJson(sealed, "other-key")).toBeNull();
    expect(csrfMatches("local-value", "local-value")).toBe(true);
    expect(csrfMatches("local-value", "other-value")).toBe(false);
  });
});
