import NextAuth from "next-auth";
import { readSsoConfig } from "@/domain/sso";

/**
 * NextAuth 기본 콜백은 등록된 redirect와 달라 세션을 만들지 않는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | session/start 이전의 기본 세션 차단
 */
export function nextAuthMayCreateSession(): boolean {
  return false;
}

const sso = readSsoConfig(process.env);

export const { handlers, auth } = NextAuth({
  providers: sso.ok
    ? [
        {
          id: "enjoyid",
          name: "EnjoyID",
          type: "oidc",
          issuer: sso.config.issuer,
          clientId: sso.config.clientId,
          clientSecret: sso.config.clientSecret,
          checks: ["pkce", "state", "nonce"],
          authorization: { params: { scope: "openid email profile" } },
        },
      ]
    : [],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn() {
      return nextAuthMayCreateSession();
    },
  },
});
