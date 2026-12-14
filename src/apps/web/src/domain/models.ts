export type Transport = "api" | "local-http" | "official-cli";

export type ModelProfileInput = {
  id: string;
  provider: string;
  modelId: string;
  tier: "high" | "low" | "mid";
  transport: Transport;
  billingMode: "subscription" | "metered" | "unknown";
  supportsTools: boolean;
  envVarName?: string;
  secretValue?: string;
  baseUrl?: string;
  token?: string;
};

export function validateProfile(input: ModelProfileInput): { ok: true; stored: StoredProfile } | { ok: false; reason: string } {
  if (input.secretValue || input.token) return { ok: false, reason: "secret" };
  if (input.transport === "api" && !input.envVarName) return { ok: false, reason: "env" };
  if (input.transport === "local-http" && !input.baseUrl) return { ok: false, reason: "url" };
  if (input.transport === "official-cli" && input.envVarName) return { ok: false, reason: "cli-key" };
  return {
    ok: true,
    stored: {
      id: input.id,
      provider: input.provider,
      modelId: input.modelId,
      tier: input.tier,
      transport: input.transport,
      billingMode: input.billingMode,
      supportsTools: input.supportsTools,
      envVarName: input.transport === "api" ? input.envVarName : undefined,
      baseUrl: input.transport === "local-http" ? input.baseUrl : undefined,
    },
  };
}

export type StoredProfile = {
  id: string;
  provider: string;
  modelId: string;
  tier: "high" | "low" | "mid";
  transport: Transport;
  billingMode: "subscription" | "metered" | "unknown";
  supportsTools: boolean;
  envVarName?: string;
  baseUrl?: string;
};

export type CallResult = "ok" | "quota" | "payment" | "auth" | "lost" | "schema";

export function selectNextCall(input: {
  order: StoredProfile[];
  needsTools: boolean;
  allowExternal: boolean;
  hasPaidCeiling: boolean;
  localOnly: boolean;
  results: Record<string, CallResult>;
}): { calls: string[]; mcpUnchanged: true; stopped: boolean } {
  const calls: string[] = [];
  for (const profile of input.order) {
    if (input.needsTools && (!profile.supportsTools || profile.transport === "official-cli")) continue;
    const external = profile.transport === "api";
    if (external && (input.localOnly || !input.allowExternal || !input.hasPaidCeiling)) continue;
    calls.push(profile.id);
    const result = input.results[profile.id] ?? "ok";
    if (result === "ok") return { calls, mcpUnchanged: true, stopped: false };
    if (result === "quota" || result === "payment") continue;
    return { calls, mcpUnchanged: true, stopped: true };
  }
  return { calls, mcpUnchanged: true, stopped: true };
}
