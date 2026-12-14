export type SessionConfig = {
  nodeEnv: "development" | "production" | "test";
  issuer?: string;
  clientId?: string;
  clientSecret?: string;
  allowFakeAuth?: boolean;
};

export type CallbackClaims = {
  issuer: string;
  audience: string;
  subject: string;
  expiresAt: number;
  now: number;
};

export function operationalLoginAllowed(config: SessionConfig): boolean {
  if (config.nodeEnv !== "production") return Boolean(config.issuer && config.clientId);
  return Boolean(config.issuer && config.clientId && config.clientSecret);
}

export function sampleAdminLoginAllowed(config: SessionConfig): boolean {
  if (config.nodeEnv === "production") return false;
  return config.allowFakeAuth === true;
}

export function acceptCallback(
  expected: { issuer: string; clientId: string },
  claims: CallbackClaims,
  presentedClientId: string,
): { ok: true; key: string } | { ok: false; reason: string } {
  if (presentedClientId !== expected.clientId) return { ok: false, reason: "client" };
  if (claims.issuer !== expected.issuer) return { ok: false, reason: "issuer" };
  if (claims.audience !== expected.clientId) return { ok: false, reason: "audience" };
  if (claims.expiresAt <= claims.now) return { ok: false, reason: "expired" };
  if (!claims.subject) return { ok: false, reason: "subject" };
  return { ok: true, key: `${claims.issuer}|${claims.subject}` };
}

export function samePersonAfterEmailChange(before: string, after: string): boolean {
  return before === after;
}
