import { describe, expect, it } from "vitest";
import { selectNextCall, type StoredProfile } from "@/domain/models";
import { runVoiceTurn, speechUnchanged, validateSpeechEndpoint, type SpeechPair } from "@/domain/voice";

const local: StoredProfile = {
  id: "local",
  provider: "local",
  modelId: "small",
  tier: "low",
  transport: "local-http",
  billingMode: "unknown",
  supportsTools: false,
  baseUrl: "http://127.0.0.1:11434",
};
const api: StoredProfile = {
  id: "api",
  provider: "xai",
  modelId: "grok",
  tier: "high",
  transport: "api",
  billingMode: "metered",
  supportsTools: true,
  envVarName: "XAI_API_KEY",
};

const speech: SpeechPair = {
  stt: { baseUrl: "http://127.0.0.1:8080", modelId: "whisper-small" },
  tts: { baseUrl: "http://127.0.0.1:8081", modelId: "piper" },
};

describe("음성 입출력", () => {
  it("주소가 없으면 외부 호출은 0회다", async () => {
    let calls = 0;
    const result = await runVoiceTurn({
      speech: { stt: null, tts: null },
      localOnly: false,
      allowExternal: true,
      hasPaidCeiling: true,
      ctoOrder: [api],
      audio: new Uint8Array([1]),
      transcribe: async () => {
        calls += 1;
        return "안녕";
      },
      speak: async () => {
        calls += 1;
        return new Uint8Array();
      },
      ctoReply: async () => {
        calls += 1;
        return "답";
      },
    });
    expect(result.status).toBe("disconnected");
    expect(result.externalCalls).toBe(0);
    expect(calls).toBe(0);
  });

  it("로컬 전용 프로젝트는 CTO API를 호출하지 않는다", async () => {
    const called: string[] = [];
    const result = await runVoiceTurn({
      speech,
      localOnly: true,
      allowExternal: true,
      hasPaidCeiling: true,
      ctoOrder: [local, api],
      audio: new Uint8Array([1]),
      transcribe: async () => "오늘 할 일",
      speak: async () => new Uint8Array([2]),
      ctoReply: async (id) => {
        called.push(id);
        return "정리했습니다.";
      },
    });
    expect(result.ctoApiCalls).toBe(0);
    expect(called).toEqual(["local"]);
    const blocked = selectNextCall({
      order: [local, api],
      needsTools: false,
      allowExternal: true,
      hasPaidCeiling: true,
      localOnly: true,
      results: { local: "ok" },
    });
    expect(blocked.calls).not.toContain("api");
  });

  it("음성으로 말한 승인은 도구를 호출하지 않는다", async () => {
    const result = await runVoiceTurn({
      speech,
      localOnly: false,
      allowExternal: true,
      hasPaidCeiling: true,
      ctoOrder: [api],
      audio: new Uint8Array([1]),
      transcribe: async () => "승인",
      speak: async () => new Uint8Array([2]),
      ctoReply: async () => "실행",
    });
    expect(result.toolCalls).toBe(0);
    expect(result.ctoApiCalls).toBe(0);
    expect(result.transcript).toBe("승인");
  });

  it("CTO 모델만 바꿔도 음성 주소는 같다", () => {
    const afterSwitch = { ...speech };
    expect(speechUnchanged(speech, afterSwitch)).toBe(true);
    expect(validateSpeechEndpoint({ baseUrl: "https://api.example.com", modelId: "whisper" }).ok).toBe(false);
    expect(validateSpeechEndpoint({ baseUrl: "http://127.0.0.1:8080", modelId: "whisper", secret: "sk" }).ok).toBe(false);
  });
});
