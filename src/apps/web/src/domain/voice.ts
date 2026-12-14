import { selectNextCall, type StoredProfile } from "@/domain/models";

export type SpeechEndpoint = {
  baseUrl: string;
  modelId: string;
};

export type SpeechPair = {
  stt: SpeechEndpoint | null;
  tts: SpeechEndpoint | null;
};

/**
 * 로컬 음성 주소만 받는다. 비밀 값과 외부 호스트는 거절한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | STT와 TTS는 CTO 모델 순서와 분리
 */
export function validateSpeechEndpoint(input: {
  baseUrl?: string;
  modelId?: string;
  secret?: string;
}): { ok: true; endpoint: SpeechEndpoint } | { ok: false; reason: "empty" | "secret" | "remote" | "model" } {
  if (input.secret) return { ok: false, reason: "secret" };
  const baseUrl = input.baseUrl?.trim() ?? "";
  const modelId = input.modelId?.trim() ?? "";
  if (!baseUrl && !modelId) return { ok: false, reason: "empty" };
  if (!baseUrl) return { ok: false, reason: "empty" };
  if (!modelId) return { ok: false, reason: "model" };
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    return { ok: false, reason: "remote" };
  }
  if (!isLoopback(url.hostname)) return { ok: false, reason: "remote" };
  return { ok: true, endpoint: { baseUrl: url.origin, modelId } };
}

/**
 * 음성 턴을 로컬 STT와 TTS로만 변환한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 주소가 없거나 실패하면 유료 음성 API로 넘기지 않음
 */
export async function recognizeSpeech(input: {
  stt: SpeechEndpoint | null;
  audio: Uint8Array;
  transcribe: (endpoint: SpeechEndpoint, audio: Uint8Array) => Promise<string>;
}): Promise<{ status: "ok" | "disconnected"; transcript: string; toolCalls: 0; externalCalls: 0 }> {
  if (!input.stt) return { status: "disconnected", transcript: "", toolCalls: 0, externalCalls: 0 };
  try {
    const transcript = (await input.transcribe(input.stt, input.audio)).trim();
    return { status: "ok", transcript, toolCalls: 0, externalCalls: 0 };
  } catch {
    return { status: "disconnected", transcript: "", toolCalls: 0, externalCalls: 0 };
  }
}

export async function runVoiceTurn(input: {
  speech: SpeechPair;
  localOnly: boolean;
  allowExternal: boolean;
  hasPaidCeiling: boolean;
  ctoOrder: StoredProfile[];
  audio: Uint8Array;
  transcribe: (endpoint: SpeechEndpoint, audio: Uint8Array) => Promise<string>;
  speak: (endpoint: SpeechEndpoint, text: string) => Promise<Uint8Array>;
  ctoReply: (profileId: string) => Promise<string>;
}): Promise<{
  status: "ok" | "disconnected";
  transcript: string;
  reply: string;
  audio: Uint8Array | null;
  externalCalls: number;
  ctoApiCalls: number;
  toolCalls: number;
}> {
  const heard = await recognizeSpeech({ stt: input.speech.stt, audio: input.audio, transcribe: input.transcribe });
  if (heard.status === "disconnected") {
    return { status: "disconnected", transcript: "", reply: "", audio: null, externalCalls: 0, ctoApiCalls: 0, toolCalls: 0 };
  }
  const transcript = heard.transcript;
  if (transcript === "승인") {
    return {
      status: "ok",
      transcript,
      reply: "승인 문장은 결정이 아닙니다.",
      audio: null,
      externalCalls: 0,
      ctoApiCalls: 0,
      toolCalls: 0,
    };
  }
  const selected = selectNextCall({
    order: input.ctoOrder,
    needsTools: false,
    allowExternal: input.allowExternal,
    hasPaidCeiling: input.hasPaidCeiling,
    localOnly: input.localOnly,
    results: {},
  });
  const ctoApiCalls = selected.calls.filter((id) => input.ctoOrder.find((profile) => profile.id === id)?.transport === "api").length;
  let reply = "받았습니다.";
  const localProfile = selected.calls
    .map((id) => input.ctoOrder.find((profile) => profile.id === id))
    .find((profile) => profile && profile.transport !== "api");
  if (localProfile) reply = await input.ctoReply(localProfile.id);
  if (!input.speech.tts) {
    return { status: "disconnected", transcript, reply, audio: null, externalCalls: 0, ctoApiCalls, toolCalls: 0 };
  }
  try {
    const audio = await input.speak(input.speech.tts, reply);
    return { status: "ok", transcript, reply, audio, externalCalls: 0, ctoApiCalls, toolCalls: 0 };
  } catch {
    return { status: "disconnected", transcript, reply, audio: null, externalCalls: 0, ctoApiCalls, toolCalls: 0 };
  }
}

/**
 * CTO 모델 교체와 음성 주소가 서로 독립인지 본다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 모델 순서만 바뀌어도 STT와 TTS는 유지
 */
export function speechUnchanged(before: SpeechPair, after: SpeechPair): boolean {
  return endpointKey(before.stt) === endpointKey(after.stt) && endpointKey(before.tts) === endpointKey(after.tts);
}

function endpointKey(endpoint: SpeechEndpoint | null): string {
  return endpoint ? `${endpoint.baseUrl}|${endpoint.modelId}` : "";
}

function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "[::1]" || hostname === "::1";
}
