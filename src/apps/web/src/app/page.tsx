import Link from "next/link";
import { configFromEnv, currentState } from "@/server/current";
import { sampleAdminLoginAllowed } from "@/domain/identity";
import { allowNotice, noticeText, readSsoConfig } from "@/domain/sso";
import { needsFreshCard } from "@/domain/approval";
import { ruleCardView } from "@/domain/memory";
import { Landing } from "@/ui/landing";
import { VoiceTurn } from "@/ui/voice-turn";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/native-select";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";

/**
 * 로그인 전 랜딩과 로그인 후 대화·승인 화면을 그린다.
 *
 * @history
 * 2026-12-14 | 로고와 대화 배치 | 입장 화면에 워드마크, 말풍선과 큐 숫자를 구분
 * 2026-12-14 | 작업 규칙 승인 카드 | 제안된 규칙만 카드로 표시
 * 2026-12-14 | 세션 없을 때 랜딩 | EnjoyID 로그인과 적용 기술을 같은 화면에 표시
 * 2026-12-14 | Smith 표기 적용 | AI 파트너의 사용자용 이름 통일
 * 2026-12-14 | 대화 화면을 shadcn으로 교체 | 카드·버튼·입력을 공통 컴포넌트로 표시
 */
export default async function MainPage({ searchParams }: { searchParams: Promise<{ notice?: string; central?: string }> }) {
  const state = await currentState();
  const query = await searchParams;
  if (!state.user) {
    const notice = allowNotice(query.notice ?? null) ?? state.notice;
    const loginHref = notice === "reauthenticate" ? "/auth/login?reauth=1" : "/auth/login";
    return (
      <Landing
        loginHref={loginHref}
        loginReady={readSsoConfig(process.env).ok}
        notice={notice ? noticeText(notice) : null}
        dormant={notice === "account_dormant"}
        centralUnconfirmed={query.central === "unconfirmed"}
        reauthCsrf={notice === "reauthenticate" ? state.csrf : null}
        devSession={sampleAdminLoginAllowed(configFromEnv())}
      />
    );
  }
  const fresh = needsFreshCard("normal", "exec|complete|0|", true);
  return (
    <main className="grid min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_300px]">
      <section className="flex min-w-0 flex-col">
        <div className="flex items-center border-b bg-card/70 px-4 py-3">
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            프로젝트
            <NativeSelect aria-label="프로젝트" className="w-60" defaultValue={state.projects[0]?.id}>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name} · {project.classification === "company" ? "회사" : "개인"}</option>
              ))}
            </NativeSelect>
          </label>
        </div>
        <div className="flex flex-1 flex-col gap-2.5 overflow-auto px-4 py-5">
          {state.messages.map((message) => (
            <article key={message.id} className={message.role === "user" ? "ml-auto w-fit max-w-[min(640px,88%)] rounded-2xl rounded-br-md bg-secondary px-3.5 py-3 leading-relaxed" : "w-fit max-w-[min(640px,88%)] rounded-2xl rounded-bl-md border bg-card px-3.5 py-3 leading-relaxed"}>{message.body}</article>
          ))}
          {query.notice === "not-approval" ? <Alert><AlertDescription>승인 문장은 결정이 아닙니다. 도구를 호출하지 않았습니다.</AlertDescription></Alert> : null}
          {query.central === "unconfirmed" ? (
            <Alert>
              <AlertDescription>중앙 로그아웃을 확인하지 못했습니다. 로컬 세션은 유지했습니다.</AlertDescription>
              <form action="/api/logout" method="post" className="mt-2">
                <input type="hidden" name="csrf" value={state.csrf ?? ""} />
                <Button type="submit" name="scope" value="central" variant="outline" className="h-10">다시 시도</Button>
              </form>
            </Alert>
          ) : null}
          {query.notice === "end_failed" ? <Alert><AlertDescription>{noticeText("end_failed")}</AlertDescription></Alert> : null}
          {query.notice === "handoff_mismatch" ? <Alert><AlertDescription>{noticeText("handoff_mismatch")}</AlertDescription></Alert> : null}
        </div>
        <Card aria-label="승인 카드" className="mx-4 mb-3">
          <CardHeader>
            <CardTitle>알파 · 문서 작성 · normal · 예상 상한 미확인</CardTitle>
            <CardDescription>{fresh ? "이 요청은 승인 전입니다." : "자동 승인 범위에 있습니다."}</CardDescription>
          </CardHeader>
          <CardFooter className="gap-2">
            <Button type="button" className="h-10">승인</Button>
            <Button type="button" variant="destructive" className="h-10">거절</Button>
          </CardFooter>
        </Card>
        {state.workingRules.filter((rule) => rule.status === "proposed").map((rule) => {
          const card = ruleCardView(rule);
          return (
            <Card key={rule.id} aria-label="작업 규칙 승인" className="mx-4 mb-3">
              <CardHeader>
                <CardTitle>{card.workGroupId} · {card.scope === "project" ? "프로젝트" : "계정"} · rule.activate</CardTitle>
                <CardDescription>{card.body}</CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">이후 역할 입력에 포함됩니다. 토큰 추정치 {card.tokenEstimate}. 확정액은 없습니다.</CardContent>
              <CardFooter className="gap-2">
                <Button type="button" className="h-10">승인</Button>
                <Button type="button" variant="destructive" className="h-10">거절</Button>
              </CardFooter>
            </Card>
          );
        })}
        <form className="flex flex-col gap-2 border-t bg-card p-4 sm:flex-row sm:items-end" action="/api/chat" method="post">
          <Textarea name="body" aria-label="Smith에게 보내기" placeholder="Smith에게 말하기" className="min-h-16 flex-1" />
          <VoiceTurn workGroupId={state.projects[0]?.id ?? ""} />
          <Button type="submit" className="h-10">보내기</Button>
        </form>
      </section>
      <aside className="border-t bg-card p-4 lg:border-t-0 lg:border-l">
        <h2 className="text-lg font-semibold">큐</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <div>
            <dt className="text-xs text-muted-foreground">실행 중</dt>
            <dd className="text-2xl font-semibold tabular-nums">0</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">승인 대기</dt>
            <dd className="text-2xl font-semibold tabular-nums">1</dd>
          </div>
        </dl>
        <Separator className="my-4" />
        <p className="text-sm leading-relaxed text-muted-foreground">승인 대기는 슬롯을 차지하지 않습니다.</p>
        <p className="mt-3"><Link href="/settings" className="text-sm text-primary underline-offset-4 hover:underline">설정</Link></p>
      </aside>
    </main>
  );
}
