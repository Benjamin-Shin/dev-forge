"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * 사용자가 연 동안만 녹음하고, 끝나면 로컬 인식으로 보낸다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 상시 청취와 웨이크워드는 두지 않음
 * 2026-12-14 | 마이크 버튼을 shadcn으로 교체 | 대화 화면과 같은 버튼 체계
 */
export function VoiceTurn({ workGroupId }: { workGroupId: string }) {
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [listening, setListening] = useState(false);
  const [note, setNote] = useState("");

  async function toggle() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      recorderRef.current.stop();
      return;
    }
    const media = navigator.mediaDevices;
    if (!media?.getUserMedia) {
      setNote("이 브라우저에서는 마이크를 열 수 없습니다.");
      return;
    }
    const stream = await media.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    recorder.addEventListener("dataavailable", (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    });
    recorder.addEventListener("stop", () => {
      stream.getTracks().forEach((track) => track.stop());
      recorderRef.current = null;
      setListening(false);
      const audio = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
      void submit(audio);
    });
    recorderRef.current = recorder;
    setListening(true);
    recorder.start();
  }

  async function submit(audio: Blob) {
    const selected = document.querySelector<HTMLSelectElement>('select[aria-label="프로젝트"]')?.value || workGroupId;
    const body = new FormData();
    body.set("workGroupId", selected);
    body.set("audio", audio, "turn.webm");
    const response = await fetch("/api/voice/transcribe", { method: "POST", body });
    const payload = (await response.json()) as { status?: string; transcript?: string; toolCalls?: number };
    if (!response.ok || payload.status === "disconnected") {
      setNote("음성 모델이 연결되어 있지 않습니다.");
      return;
    }
    const transcript = payload.transcript ?? "";
    const spoken = transcript === "승인" ? "승인 문장은 결정이 아닙니다." : "받았습니다.";
    if (transcript === "승인" && payload.toolCalls === 0) {
      setNote("승인 문장은 결정이 아닙니다. 도구를 호출하지 않았습니다.");
    }
    await playReply(selected, spoken);
    const chat = document.createElement("form");
    chat.method = "post";
    chat.action = "/api/chat";
    const field = document.createElement("input");
    field.name = "body";
    field.value = transcript;
    chat.append(field);
    document.body.append(chat);
    chat.submit();
  }

  return (
    <>
      <Button className="h-10" variant={listening ? "secondary" : "outline"} type="button" aria-label="마이크" onClick={() => void toggle()}>
        {listening ? "듣는 중" : "마이크"}
      </Button>
      {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
    </>
  );
}

async function playReply(workGroupId: string, text: string) {
  const body = new FormData();
  body.set("workGroupId", workGroupId);
  body.set("text", text);
  const response = await fetch("/api/voice/speak", { method: "POST", body });
  const payload = (await response.json()) as { status?: string; audio?: string };
  if (payload.status !== "ok" || !payload.audio) return;
  const binary = atob(payload.audio);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  const url = URL.createObjectURL(new Blob([bytes], { type: "audio/mpeg" }));
  const audio = new Audio(url);
  await audio.play().catch(() => undefined);
  URL.revokeObjectURL(url);
}
