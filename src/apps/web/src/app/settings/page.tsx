import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { currentState } from "@/server/current";
import { readSpeechForm } from "@/server/speech";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

/**
 * 현재 사용자의 모델, 프로젝트, 이 PC 설정을 보여 준다.
 *
 * @history
 * 2026-12-14 | 활성 작업 규칙 목록 | 이 계정의 프로젝트 규칙만 표시
 * 2026-12-14 | Smith 표기 적용 | AI 파트너의 사용자용 이름 통일
 * 2026-12-14 | 설정 폼을 shadcn 입력으로 교체 | 저장 필드와 전송 방식은 유지
 */
export default async function SettingsPage() {
  const state = await currentState();
  if (!state.user) redirect(state.notice ? `/?notice=${state.notice}` : "/");
  const speech = readSpeechForm();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">내 모델</CardTitle>
          <CardDescription>키 값은 받지 않습니다. 사용량이 확인되지 않으면 미확인으로 표시합니다.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <Field label="Smith 모델 연결 방식">
            <NativeSelect name="cto" defaultValue="official-cli">
              <option value="official-cli">공식 CLI 우선</option>
              <option value="api">API 우선</option>
            </NativeSelect>
          </Field>
          <Field label="환경변수 이름">
            <Input name="env" defaultValue="XAI_API_KEY" aria-label="환경변수 이름" className="h-10" />
          </Field>
        </CardContent>
      </Card>
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">내 프로젝트</h2>
        {state.projects.map((project) => (
          <Card key={project.id}>
            <form action="/api/settings" method="post">
              <input type="hidden" name="workGroupId" value={project.id} />
              <CardHeader>
                <CardTitle>{project.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="구분">
                  <NativeSelect name="classification" defaultValue={project.classification}>
                    <option value="company">회사</option>
                    <option value="personal">개인</option>
                  </NativeSelect>
                </Field>
                <Field label="작업 폴더">
                  <Input name="folder" defaultValue={state.folder} placeholder="실행기에서 확인한 경로" className="h-10" />
                </Field>
                <Field label="설계원칙 DESIGN.md">
                  <Textarea name="design" defaultValue={state.designBody} rows={4} />
                </Field>
                <Field label="큐">
                  <NativeSelect name="queue" defaultValue={state.queueMode}>
                    <option value="sequential">순차</option>
                    <option value="parallel">병렬</option>
                  </NativeSelect>
                </Field>
                <fieldset className="space-y-2 rounded-lg border p-4">
                  <legend className="px-1 text-sm text-muted-foreground">정책</legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="autoNormal" className="size-4 accent-primary" />
                    normal 자동 승인
                  </label>
                  <p className="text-sm text-muted-foreground">payment, delete, rule.activate에는 자동 승인 스위치가 없습니다.</p>
                </fieldset>
                <Button className="h-10" type="submit">저장</Button>
                <div>
                  <h3 className="text-base font-semibold">활성 작업 규칙</h3>
                  <ul className="mt-2 space-y-1 text-sm">
                    {state.workingRules.filter((rule) => rule.workGroupId === project.id && rule.status === "active").map((rule) => (
                      <li key={rule.id}>{rule.scope === "project" ? "프로젝트" : "계정"} · {rule.body}</li>
                    ))}
                  </ul>
                  {state.workingRules.some((rule) => rule.workGroupId === project.id && rule.status === "active") ? null : <p className="mt-2 text-sm text-muted-foreground">활성 작업 규칙이 없습니다.</p>}
                </div>
              </CardContent>
            </form>
          </Card>
        ))}
      </section>
      <Card>
        <CardHeader>
          <CardTitle>이 PC</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="실행기 슬롯">
            <Input name="slots" type="number" min={1} defaultValue={1} className="h-10" />
          </Field>
          <form action="/api/voice/settings" method="post" className="space-y-4">
            <div>
              <h3 className="text-base font-semibold">음성</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">STT와 TTS는 Smith 모델 순서와 따로 둡니다. 주소는 이 PC의 OpenAI 호환 로컬 주소입니다.</p>
            </div>
            <Field label="STT 주소">
              <Input name="sttUrl" defaultValue={speech.sttUrl} placeholder="http://127.0.0.1:8080" aria-label="STT 주소" className="h-10" />
            </Field>
            <Field label="STT 모델">
              <Input name="sttModel" defaultValue={speech.sttModel} aria-label="STT 모델" className="h-10" />
            </Field>
            <Field label="TTS 주소">
              <Input name="ttsUrl" defaultValue={speech.ttsUrl} placeholder="http://127.0.0.1:8081" aria-label="TTS 주소" className="h-10" />
            </Field>
            <Field label="TTS 모델">
              <Input name="ttsModel" defaultValue={speech.ttsModel} aria-label="TTS 모델" className="h-10" />
            </Field>
            <Button className="h-10" type="submit">음성 저장</Button>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Label className="h-auto flex-col items-stretch gap-1.5 font-normal text-muted-foreground">
      {label}
      {children}
    </Label>
  );
}
