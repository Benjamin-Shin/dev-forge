import { BrandLogo } from "@/ui/brand";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * 세션이 없을 때 보여주는 제품 소개와 로그인 진입점이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 적용된 실행과 Headroom·Task Observer 요소를 로그인 전에 표시
 * 2026-12-14 | 홍보 랜딩 개편 | 프로젝트 가치와 현재 제공 범위, 모델 연결 계획을 구분
 * 2026-12-14 | 중앙 재인증 버튼 | 로그인 링크만으로 재인증 완료로 보지 않음
 * 2026-12-14 | AI 파트너 소개 | 기획부터 코드까지 다양한 작업을 예로 제시
 * 2026-12-14 | Smith 표기 적용 | AI 파트너의 사용자용 이름 통일
 * 2026-12-14 | 랜딩을 shadcn Card와 Button으로 교체 | 소개 문구와 로그인 동작은 유지
 */
export function Landing(props: {
  loginHref: string;
  loginReady: boolean;
  notice: string | null;
  dormant: boolean;
  centralUnconfirmed: boolean;
  reauthCsrf: string | null;
  devSession: boolean;
}) {
  const startAction = props.reauthCsrf ? (
    <form action="/auth/reauthenticate" method="post"><input type="hidden" name="csrf" value={props.reauthCsrf} /><Button className="h-10" type="submit">EnjoyID에서 다시 인증하기</Button></form>
  ) : props.loginReady ? <Button asChild className="h-10"><a href={props.loginHref}>EnjoyID로 시작하기 <span aria-hidden="true">↗</span></a></Button> : null;
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-16 px-4 py-10 max-[390px]:px-3">
      <section className="grid items-center gap-8 lg:grid-cols-2" aria-labelledby="landing-title">
        <div>
          <p className="mb-5 text-xs font-semibold tracking-[0.15em] text-primary">DEVFORGE · WHERE IDEAS TAKE SHAPE.</p>
          <h1 id="landing-title" className="mb-6 text-4xl leading-tight font-semibold sm:text-5xl">혼자 시작한 일도,<br /><span className="text-primary">함께 고민하면</span><br />길이 보이니까.</h1>
          <p className="max-w-[34em] text-lg leading-relaxed text-muted-foreground"><strong className="text-foreground">당신의 AI 파트너, Smith(스미스)를 만나보세요.</strong><br />메모 한 줄을 기획안으로 다듬을 때도, 첫 화면을 설계하고 코드를 고칠 때도. 다음에 할 일을 함께 고민할 Smith를 준비하고 있습니다.</p>
          <div className="mt-6 flex flex-wrap items-center gap-3 max-[390px]:[&_a]:w-full max-[390px]:[&_button]:w-full max-[390px]:[&_form]:w-full">
            {startAction ?? <p className="text-sm text-muted-foreground">로그인 연결을 준비하고 있습니다.</p>}
            <Button asChild variant="link" className="h-10 px-0"><a href="#possibilities">DevForge 알아보기 <span aria-hidden="true">↓</span></a></Button>
            {props.devSession ? <form action="/api/dev-session" method="post"><Button className="h-10" variant="outline" type="submit">개발 세션으로 화면 확인</Button></form> : null}
          </div>
          <p className="mt-3 text-sm text-muted-foreground">개발 중인 프리뷰 · AI 모델 실행은 아직 연결 전입니다.</p>
          {props.notice ? <p className="mt-3 text-sm" role="status">{props.notice}</p> : null}
          {props.dormant ? <p className="mt-2"><a className="text-primary underline-offset-4 hover:underline" href="https://auth.enjoydev.net/account">계정 재인증</a></p> : null}
          {props.centralUnconfirmed ? <div className="mt-3 rounded-lg border bg-card p-3 text-sm" role="status"><p>로컬 세션은 종료했습니다. 중앙 로그아웃은 확인되지 않았습니다.</p><form className="mt-2" action="/api/logout" method="post"><input type="hidden" name="scope" value="central" /><Button className="h-10" variant="outline" type="submit">중앙 로그아웃 다시 시도</Button></form></div> : null}
        </div>
        <Card className="bg-[#241747] text-[#f5f7fb] ring-0" aria-label="DevForge가 지향하는 작업 흐름">
          <CardHeader>
            <div className="flex items-center justify-between gap-3"><BrandLogo tone="dark" className="h-10 w-auto" /><span className="text-[11px] tracking-[0.12em] text-[#c6b4e5]">WORKSPACE CONCEPT</span></div>
            <CardTitle className="text-2xl text-[#f5f7fb]">Smith와 함께할<br />프로젝트의 첫걸음</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              <li className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#aa89e566] text-xs text-[#d8c6ff]">01</span><div><strong>목표를 나누고</strong><p className="mt-1 text-sm text-[#d0c4df]">만들고 싶은 것과 지켜야 할 조건</p></div></li>
              <li className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#aa89e566] text-xs text-[#d8c6ff]">02</span><div><strong>작업을 구체화하고</strong><p className="mt-1 text-sm text-[#d0c4df]">프로젝트의 맥락에 맞는 계획과 변경안</p></div></li>
              <li className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg border border-[#aa89e566] text-xs text-[#d8c6ff]">03</span><div><strong>내가 결정합니다</strong><p className="mt-1 text-sm text-[#d0c4df]">범위와 근거를 확인한 뒤 승인</p></div></li>
            </ol>
            <p className="mt-4 text-xs text-[#c6b4d9]">제품 방향을 설명하는 예시입니다. 실제 실행 결과가 아닙니다.</p>
          </CardContent>
        </Card>
      </section>

      <section id="possibilities" className="space-y-6" aria-labelledby="value-title">
        <p className="text-xs font-semibold tracking-[0.15em] text-primary">WHY SMITH?</p>
        <h2 id="value-title" className="text-3xl font-semibold sm:text-4xl">생각을 벼려, 현실로.</h2>
        <p className="max-w-3xl leading-relaxed text-muted-foreground">DevForge의 Forge는 대장간을 뜻합니다. 대장장이(Blacksmith)가 쇠를 두드려 모양을 잡듯, 대화를 나누며 아이디어를 함께 다듬는 파트너라는 뜻으로 Smith라는 이름을 붙였습니다.</p>
        <div className="grid gap-4 md:grid-cols-3">
          <Card><CardHeader><p className="text-xs tracking-wider text-primary">01 / CONTEXT</p><CardTitle className="text-xl">대화는 이어지고,<br />결정은 쌓이도록.</CardTitle></CardHeader><CardContent className="leading-relaxed text-muted-foreground">지난번에 정한 독자와 글의 톤을 매번 설명하지 않아도 되도록, 프로젝트별로 중요한 결정을 기억하는 기능을 준비합니다.</CardContent></Card>
          <Card><CardHeader><p className="text-xs tracking-wider text-primary">02 / WORKSPACE</p><CardTitle className="text-xl">내가 쓰던 자료로<br />이어서.</CardTitle></CardHeader><CardContent className="leading-relaxed text-muted-foreground">기획안부터 소스 코드까지, 내가 고른 폴더 안에서 기존 자료와 작업 원칙에 맞춰 수정안을 제안하도록 설계합니다.</CardContent></Card>
          <Card><CardHeader><p className="text-xs tracking-wider text-primary">03 / CONTROL</p><CardTitle className="text-xl">AI와 일해도,<br />결정권은 내게.</CardTitle></CardHeader><CardContent className="leading-relaxed text-muted-foreground">어떤 내용을 바꿀지, 비용은 얼마나 들지 먼저 확인하고 직접 승인할 수 있도록 준비합니다.</CardContent></Card>
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-labelledby="models-title">
        <div><p className="text-xs font-semibold tracking-[0.15em] text-primary">MORE CHOICE. YOUR WAY.</p><h2 id="models-title" className="mt-3 text-3xl font-semibold sm:text-4xl">모델의 선택은 넓게.<br />작업 방식은 나답게.</h2><p className="mt-4 leading-relaxed text-muted-foreground">Claude, OpenAI, Grok을 비롯한 다양한 AI 모델과 업체로 연결 선택지를 넓혀갑니다. 공식 CLI와 로컬 LLM API를 우선하고, 업체의 유료 API는 선택 연결로 준비합니다.</p></div>
        <div className="grid gap-3">
          <Card><CardHeader><Badge variant="secondary">우선 연동 예정</Badge><CardTitle>공식 CLI</CardTitle></CardHeader><CardContent className="text-sm leading-relaxed text-muted-foreground">사용자가 로그인한 공식 도구를 연결하는 방식. 도구별 지원 범위와 이용 조건을 확인하며 확장합니다.</CardContent></Card>
          <Card><CardHeader><Badge variant="secondary">우선 연동 예정</Badge><CardTitle>로컬 LLM API</CardTitle></CardHeader><CardContent className="text-sm leading-relaxed text-muted-foreground">내 PC의 OpenAI 호환 HTTP 서버를 연결하는 방식. 로컬 모델을 중심으로 작업할 수 있도록 준비합니다.</CardContent></Card>
          <Card><CardHeader><Badge variant="outline">선택 연동 예정</Badge><CardTitle>업체 제공 API</CardTitle></CardHeader><CardContent className="text-sm leading-relaxed text-muted-foreground">필요할 때 별도 설정과 비용 한도로 선택하는 경로. 유료 경로로 자동 전환하지 않는 것이 기본입니다.</CardContent></Card>
        </div>
      </section>

      <section id="availability-title" className="grid gap-8 lg:grid-cols-2" aria-labelledby="availability-heading">
        <div><p className="text-xs font-semibold tracking-[0.15em] text-primary">WHERE WE ARE</p><h2 id="availability-heading" className="mt-3 text-3xl font-semibold sm:text-4xl">지금의 DevForge,<br />그리고 다음 단계.</h2><p className="mt-4 text-muted-foreground">현재 화면과 앞으로의 실행 기능을 구분해 안내합니다.</p></div>
        <dl className="space-y-4">
          <div><dt><Badge>현재 구현 범위</Badge></dt><dd className="mt-2 leading-relaxed text-muted-foreground">EnjoyID 로그인 연동, 프로젝트별 대화·승인 카드·큐 화면, 모델·작업 폴더·설계원칙 설정. 로그인에는 운영 환경 설정과 계정 접근 확인이 필요합니다.</dd></div>
          <div><dt><Badge variant="outline">연동·검증 예정</Badge></dt><dd className="mt-2 leading-relaxed text-muted-foreground">실제 AI 모델 응답과 도구 실행의 전체 흐름. 현재 대화 화면은 AI가 응답하거나 작업을 실행하는 기능을 제공하지 않습니다. 로컬 음성은 변환 서버 연결과 검증이 필요하며, 자가진화는 합성 기록의 관찰·제안 단계입니다.</dd></div>
        </dl>
      </section>

      <section className="space-y-4" aria-labelledby="closing-title">
        <p className="text-xs font-semibold tracking-[0.15em] text-primary">BUILD WHAT COMES NEXT</p>
        <h2 id="closing-title" className="text-3xl font-semibold sm:text-4xl">다음 아이디어를,<br />Smith와 구체화하세요.</h2>
        <p className="leading-relaxed text-muted-foreground">일터에서 맡은 일부터 혼자 시작한 프로젝트까지.<br />당신이 만들고 싶은 것에서 시작합니다.</p>
        {startAction ?? <Button asChild variant="link" className="h-10 px-0"><a href="#availability-heading">현재 제공 범위 확인하기 ↑</a></Button>}
        <p className="text-sm text-muted-foreground">프리뷰에서는 현재 구현된 화면과 설정을 확인할 수 있습니다.</p>
      </section>
      <footer className="flex flex-wrap justify-between gap-3 border-t pt-6 text-sm text-muted-foreground"><span>DevForge</span><span>내 프로젝트를 위한 AI 파트너 Smith</span></footer>
    </main>
  );
}
