import NextAuth from "next-auth";
import { operationalLoginAllowed } from "@/domain/identity";

const config = {
  nodeEnv: process.env.NODE_ENV === "production" ? "production" as const : "development" as const,
  issuer: process.env.ENJOYID_ISSUER,
  clientId: process.env.ENJOYID_CLIENT_ID,
  clientSecret: process.env.ENJOYID_CLIENT_SECRET,
};

const enabled = operationalLoginAllowed(config);

export const { handlers, auth } = NextAuth({
  providers: enabled
    ? [
        {
          id: "enjoyid",
          name: "EnjoyID",
          type: "oidc",
          issuer: process.env.ENJOYID_ISSUER,
          clientId: process.env.ENJOYID_CLIENT_ID,
          clientSecret: process.env.ENJOYID_CLIENT_SECRET,
          checks: ["pkce", "state", "nonce"],
        },
      ]
    : [],
  session: { strategy: "jwt" },
  callbacks: {
    async signIn({ profile, account }) {
      const subject = profile?.sub;
      const issuer = account?.provider === "enjoyid" ? process.env.ENJOYID_ISSUER : undefined;
      if (!subject || !issuer) return false;
      return true;
    },
  },
});
