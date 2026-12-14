import { NextResponse } from "next/server";
import { apiSession, attachSession } from "@/server/current";
import { recognizeSpeech } from "@/domain/voice";
import { readSpeech } from "@/server/speech";

/**
 * 프로젝트 음성 턴을 로컬 STT로 인식한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 소유하지 않은 프로젝트와 외부 음성 API는 거절
 */
export async function POST(request: Request) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const form = await request.formData();
  const workGroupId = String(form.get("workGroupId") ?? "");
  if (!gate.state.projects.some((project) => project.id === workGroupId)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const audio = new Uint8Array(await blobBytes(form.get("audio")));
  const result = await recognizeSpeech({
    stt: readSpeech().stt,
    audio,
    transcribe: (endpoint, bytes) => localTranscribe(endpoint.baseUrl, endpoint.modelId, bytes),
  });
  const response = NextResponse.json({
    status: result.status,
    transcript: result.transcript,
    toolCalls: result.toolCalls,
    externalCalls: result.externalCalls,
  });
  return attachSession(response, request, gate);
}

async function blobBytes(value: FormDataEntryValue | null): Promise<ArrayBuffer> {
  if (value instanceof Blob) return value.arrayBuffer();
  return new ArrayBuffer(0);
}

async function localTranscribe(baseUrl: string, modelId: string, audio: Uint8Array): Promise<string> {
  const response = await fetch(new URL("/v1/audio/transcriptions", baseUrl), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: modelId, audio: Buffer.from(audio).toString("base64") }),
  });
  if (!response.ok) throw new Error("stt");
  const body = (await response.json()) as { text?: string };
  return body.text ?? "";
}
