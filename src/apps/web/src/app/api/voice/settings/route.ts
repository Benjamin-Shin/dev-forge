import { NextResponse } from "next/server";
import { apiSession, attachSession } from "@/server/current";
import { sameOrigin } from "@/server/origin";
import { saveSpeech } from "@/server/speech";

/**
 * 이 PC의 STT와 TTS 주소를 저장한다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 키와 토큰은 받지 않음
 */
export async function POST(request: Request) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const form = await request.formData();
  const saved = saveSpeech({
    sttUrl: String(form.get("sttUrl") ?? ""),
    sttModel: String(form.get("sttModel") ?? ""),
    ttsUrl: String(form.get("ttsUrl") ?? ""),
    ttsModel: String(form.get("ttsModel") ?? ""),
  });
  if (!saved.ok) return NextResponse.json({ error: saved.reason }, { status: 400 });
  return attachSession(NextResponse.redirect(sameOrigin(request, "/settings"), 303), request, gate);
}
