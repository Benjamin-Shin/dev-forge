import { validateSpeechEndpoint, type SpeechEndpoint, type SpeechPair } from "@/domain/voice";

type StoredSpeech = { sttUrl: string; sttModel: string; ttsUrl: string; ttsModel: string };

const store: StoredSpeech = { sttUrl: "", sttModel: "", ttsUrl: "", ttsModel: "" };

/**
 * 이 PC의 음성 주소를 보관한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | CTO 모델 순서와 별도
 */
export function readSpeech(): SpeechPair {
  return { stt: endpoint(store.sttUrl, store.sttModel), tts: endpoint(store.ttsUrl, store.ttsModel) };
}

export function readSpeechForm(): StoredSpeech {
  return { ...store };
}

export function saveSpeech(input: StoredSpeech): { ok: true } | { ok: false; reason: string } {
  const stt = input.sttUrl.trim() || input.sttModel.trim()
    ? validateSpeechEndpoint({ baseUrl: input.sttUrl, modelId: input.sttModel })
    : { ok: true as const, endpoint: null };
  const tts = input.ttsUrl.trim() || input.ttsModel.trim()
    ? validateSpeechEndpoint({ baseUrl: input.ttsUrl, modelId: input.ttsModel })
    : { ok: true as const, endpoint: null };
  if (!stt.ok) return { ok: false, reason: stt.reason };
  if (!tts.ok) return { ok: false, reason: tts.reason };
  store.sttUrl = stt.endpoint?.baseUrl ?? "";
  store.sttModel = stt.endpoint?.modelId ?? "";
  store.ttsUrl = tts.endpoint?.baseUrl ?? "";
  store.ttsModel = tts.endpoint?.modelId ?? "";
  return { ok: true };
}

function endpoint(baseUrl: string, modelId: string): SpeechEndpoint | null {
  if (!baseUrl || !modelId) return null;
  const parsed = validateSpeechEndpoint({ baseUrl, modelId });
  return parsed.ok ? parsed.endpoint : null;
}
