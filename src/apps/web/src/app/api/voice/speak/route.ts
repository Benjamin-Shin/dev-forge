import { NextResponse } from "next/server";
import { apiSession, attachSession } from "@/server/current";
import { readSpeech } from "@/server/speech";

/**
 * CTO 답변 텍스트를 로컬 TTS로 읽는다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 오디오 원본은 저장하지 않음
 */
export async function POST(request: Request) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const form = await request.formData();
  const workGroupId = String(form.get("workGroupId") ?? "");
  if (!gate.state.projects.some((project) => project.id === workGroupId)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const text = String(form.get("text") ?? "").trim();
  const tts = readSpeech().tts;
  if (!tts || !text) {
    return attachSession(NextResponse.json({ status: "disconnected", externalCalls: 0 }), request, gate);
  }
  try {
    const response = await fetch(new URL("/v1/audio/speech", tts.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: tts.modelId, input: text }),
    });
    if (!response.ok) throw new Error("tts");
    const audio = Buffer.from(await response.arrayBuffer()).toString("base64");
    return attachSession(NextResponse.json({ status: "ok", audio, externalCalls: 0 }), request, gate);
  } catch {
    return attachSession(NextResponse.json({ status: "disconnected", externalCalls: 0 }), request, gate);
  }
}
