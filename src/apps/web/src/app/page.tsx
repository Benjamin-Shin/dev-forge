import Link from "next/link";
import { configFromEnv, currentState } from "@/server/current";
import { sampleAdminLoginAllowed } from "@/domain/identity";
import { allowNotice, noticeText, readSsoConfig } from "@/domain/sso";
import { needsFreshCard } from "@/domain/approval";
import { ruleCardView } from "@/domain/memory";
import { Landing } from "@/ui/landing";
import { VoiceTurn } from "@/ui/voice-turn";

/**
 * 로그인 전 랜딩과 로그인 후 대화·승인 화면을 그린다.
 *
 * @history
 * 2026-12-14 | 로고와 대화 배치 | 입장 화면에 워드마크, 말풍선과 큐 숫자를 구분
 * 2026-12-14 | 작업 규칙 승인 카드 | 제안된 규칙만 카드로 표시
 * 2026-12-14 | 세션 없을 때 랜딩 | EnjoyID 로그인과 적용 기술을 같은 화면에 표시
 * 2026-12-14 | Smith 표기 적용 | AI 파트너의 사용자용 이름 통일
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
    <main className="layout">
      <section className="chat">
        <div className="thread-bar">
          <label>
            프로젝트
            <select aria-label="프로젝트" defaultValue={state.projects[0]?.id}>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name} · {project.classification === "company" ? "회사" : "개인"}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="messages">
          {state.messages.map((message) => (
            <article key={message.id} className={message.role === "user" ? "bubble mine" : "bubble"}>{message.body}</article>
          ))}
          {query.notice === "not-approval" ? <p>승인 문장은 결정이 아닙니다. 도구를 호출하지 않았습니다.</p> : null}
          {query.central === "unconfirmed" ? (
            <div className="landing-notice" role="status">
              <p>중앙 로그아웃을 확인하지 못했습니다. 로컬 세션은 유지했습니다.</p>
              <form action="/api/logout" method="post">
                <input type="hidden" name="csrf" value={state.csrf ?? ""} />
                <button className="ghost" name="scope" value="central" type="submit">다시 시도</button>
              </form>
            </div>
          ) : null}
          {query.notice === "end_failed" ? <p>{noticeText("end_failed")}</p> : null}
          {query.notice === "handoff_mismatch" ? <p>{noticeText("handoff_mismatch")}</p> : null}
        </div>
        <article className="card" aria-label="승인 카드">
          <p>알파 · 문서 작성 · normal · 예상 상한 미확인</p>
          <p>{fresh ? "이 요청은 승인 전입니다." : "자동 승인 범위에 있습니다."}</p>
          <div className="actions">
            <button className="primary" type="button">승인</button>
            <button className="danger" type="button">거절</button>
          </div>
        </article>
        {state.workingRules.filter((rule) => rule.status === "proposed").map((rule) => {
          const card = ruleCardView(rule);
          return (
            <article key={rule.id} className="card" aria-label="작업 규칙 승인">
              <p>{card.workGroupId} · {card.scope === "project" ? "프로젝트" : "계정"} · rule.activate</p>
              <p>{card.body}</p>
              <p>이후 역할 입력에 포함됩니다. 토큰 추정치 {card.tokenEstimate}. 확정액은 없습니다.</p>
              <div className="actions">
                <button className="primary" type="button">승인</button>
                <button className="danger" type="button">거절</button>
              </div>
            </article>
          );
        })}
        <form className="composer" action="/api/chat" method="post">
          <textarea name="body" aria-label="Smith에게 보내기" placeholder="Smith에게 말하기" />
          <VoiceTurn workGroupId={state.projects[0]?.id ?? ""} />
          <button className="primary" type="submit">보내기</button>
        </form>
      </section>
      <aside className="rail">
        <h2>큐</h2>
        <dl className="stats">
          <div>
            <dt>실행 중</dt>
            <dd>0</dd>
          </div>
          <div>
            <dt>승인 대기</dt>
            <dd>1</dd>
          </div>
        </dl>
        <p>승인 대기는 슬롯을 차지하지 않습니다.</p>
        <p><Link href="/settings">설정</Link></p>
      </aside>
    </main>
  );
}
