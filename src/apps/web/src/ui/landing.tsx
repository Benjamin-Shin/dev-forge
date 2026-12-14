import { BrandLogo } from "@/ui/brand";

/**
 * 세션이 없을 때 보여주는 제품 소개와 로그인 진입점이다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 적용된 실행과 Headroom·Task Observer 요소를 로그인 전에 표시
 * 2026-12-14 | 홍보 랜딩 개편 | 프로젝트 가치와 현재 제공 범위, 모델 연결 계획을 구분
 * 2026-12-14 | 중앙 재인증 버튼 | 로그인 링크만으로 재인증 완료로 보지 않음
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
    <form action="/auth/reauthenticate" method="post"><input type="hidden" name="csrf" value={props.reauthCsrf} /><button className="primary" type="submit">EnjoyID에서 다시 인증하기</button></form>
  ) : props.loginReady ? <a className="primary" href={props.loginHref}>EnjoyID로 시작하기 <span aria-hidden="true">↗</span></a> : null;
  return (
    <main className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">YOUR PROJECT. YOUR AI CTO.</p>
          <h1 id="landing-title">혼자 만드는 프로젝트에도,<br /><span>함께할 CTO가</span><br />필요하니까.</h1>
          <p className="landing-lead">아이디어를 나누고, 개발 방향을 정하고, 중요한 결정은 직접 내리는 곳. DevForge는 내 프로젝트를 위한 AI CTO 작업공간을 만듭니다.</p>
          <div className="landing-actions">
            {startAction ?? <p className="landing-login-status">로그인 연결을 준비하고 있습니다.</p>}
            <a className="landing-more" href="#possibilities">DevForge 알아보기 <span aria-hidden="true">↓</span></a>
            {props.devSession ? <form action="/api/dev-session" method="post"><button className="ghost" type="submit">개발 세션으로 화면 확인</button></form> : null}
          </div>
          <p className="landing-stage">개발 중인 프리뷰 · AI 모델 실행은 아직 연결 전입니다.</p>
          {props.notice ? <p className="landing-notice" role="status">{props.notice}</p> : null}
          {props.dormant ? <p><a href="https://auth.enjoydev.net/account">계정 재인증</a></p> : null}
          {props.centralUnconfirmed ? <div className="landing-notice" role="status"><p>로컬 세션은 종료했습니다. 중앙 로그아웃은 확인되지 않았습니다.</p><form action="/api/logout" method="post"><input type="hidden" name="scope" value="central" /><button className="ghost" type="submit">중앙 로그아웃 다시 시도</button></form></div> : null}
        </div>
        <aside className="landing-blueprint" aria-label="DevForge가 지향하는 작업 흐름">
          <div className="landing-blueprint-top"><BrandLogo tone="dark" className="landing-logo" /><span>WORKSPACE CONCEPT</span></div>
          <p className="landing-blueprint-title">당신의 아이디어가<br />다음 단계로 이어지는 곳.</p>
          <ol className="landing-flow">
            <li><span>01</span><div><strong>목표를 나누고</strong><p>만들고 싶은 것과 지켜야 할 조건</p></div></li>
            <li><span>02</span><div><strong>작업을 구체화하고</strong><p>프로젝트의 맥락에 맞는 계획과 변경안</p></div></li>
            <li><span>03</span><div><strong>내가 결정합니다</strong><p>범위와 근거를 확인한 뒤 승인</p></div></li>
          </ol>
          <p className="landing-concept-note">제품 방향을 설명하는 예시입니다. 실제 실행 결과가 아닙니다.</p>
        </aside>
      </section>

      <section id="possibilities" className="landing-block" aria-labelledby="value-title">
        <p className="landing-eyebrow">BUILT AROUND YOUR PROJECT</p>
        <h2 id="value-title">만들고 싶은 것에 집중하세요.</h2>
        <p className="landing-section-intro">프로젝트의 맥락을 잇고, 당신의 결정을 존중하는 개발 경험을 설계합니다.</p>
        <div className="landing-grid">
          <article><span className="landing-number" aria-hidden="true">01 / CONTEXT</span><h3>대화는 이어지고,<br />결정은 쌓이도록.</h3><p>프로젝트별 기억과 입력 선별로 결정, 선호, 제약을 다음 작업에 이어갑니다. 반복 설명은 줄이고 필요한 맥락을 전하는 것이 목표입니다.</p></article>
          <article><span className="landing-number" aria-hidden="true">02 / WORKSPACE</span><h3>내 코드와 문서를<br />중심으로.</h3><p>작업 폴더와 DESIGN.md를 기준으로 변경 범위를 정합니다. 내가 정한 설계원칙에 맞춰 코드와 문서의 변경안을 검토하는 흐름을 만듭니다.</p></article>
          <article><span className="landing-number" aria-hidden="true">03 / CONTROL</span><h3>AI와 일해도,<br />결정권은 내게.</h3><p>승인 카드와 비용 한도로 중요한 결정을 확인할 수 있도록 설계합니다. 반복되는 선호도 작업 규칙으로 제안하고, 승인 후에 적용하는 방식입니다.</p></article>
        </div>
      </section>

      <section className="landing-models landing-block" aria-labelledby="models-title">
        <div><p className="landing-eyebrow">MORE CHOICE. YOUR WAY.</p><h2 id="models-title">모델의 선택은 넓게.<br />작업 방식은 나답게.</h2><p>Claude, OpenAI, Grok을 비롯한 다양한 AI 모델과 업체로 연결 선택지를 넓혀갑니다. 공식 CLI와 로컬 LLM API를 우선하고, 업체의 유료 API는 선택 연결로 준비합니다.</p></div>
        <div className="landing-routes">
          <article><span className="landing-status">우선 연동 예정</span><h3>공식 CLI</h3><p>사용자가 로그인한 공식 도구를 연결하는 방식. 도구별 지원 범위와 이용 조건을 확인하며 확장합니다.</p></article>
          <article><span className="landing-status">우선 연동 예정</span><h3>로컬 LLM API</h3><p>내 PC의 OpenAI 호환 HTTP 서버를 연결하는 방식. 로컬 모델을 중심으로 작업할 수 있도록 준비합니다.</p></article>
          <article><span className="landing-status">선택 연동 예정</span><h3>업체 제공 API</h3><p>필요할 때 별도 설정과 비용 한도로 선택하는 경로. 유료 경로로 자동 전환하지 않는 것이 기본입니다.</p></article>
        </div>
      </section>

      <section className="landing-block landing-availability" aria-labelledby="availability-title">
        <div><p className="landing-eyebrow">WHERE WE ARE</p><h2 id="availability-title">지금의 DevForge,<br />그리고 다음 단계.</h2><p>현재 화면과 앞으로의 실행 기능을 구분해 안내합니다.</p></div>
        <dl><div><dt><span className="landing-status available">현재 구현 범위</span></dt><dd>EnjoyID 로그인 연동, 프로젝트별 대화·승인 카드·큐 화면, 모델·작업 폴더·설계원칙 설정. 로그인에는 운영 환경 설정과 계정 접근 확인이 필요합니다.</dd></div><div><dt><span className="landing-status">연동·검증 예정</span></dt><dd>실제 AI 모델 응답과 도구 실행의 전체 흐름. 현재 대화 화면은 AI 개발 작업을 실행하지 않습니다. 로컬 음성은 변환 서버 연결과 검증이 필요하며, 자가진화는 합성 기록의 관찰·제안 단계입니다.</dd></div></dl>
      </section>

      <section className="landing-closing" aria-labelledby="closing-title">
        <p className="landing-eyebrow">BUILD WHAT COMES NEXT</p><h2 id="closing-title">다음 아이디어를,<br />함께 구체화하세요.</h2><p>회사 프로젝트부터 개인 사이드 프로젝트까지.<br />당신이 만들고 싶은 것에서 시작합니다.</p>
        {startAction ?? <a className="landing-more" href="#availability-title">현재 제공 범위 확인하기 ↑</a>}
        <p className="landing-stage">프리뷰에서는 현재 구현된 화면과 설정을 확인할 수 있습니다.</p>
      </section>
      <footer className="landing-footer"><span>DevForge</span><span>내 프로젝트를 위한 AI CTO 작업공간</span></footer>
    </main>
  );
}
