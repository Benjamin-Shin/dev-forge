import Link from "next/link";
import { configFromEnv, currentState } from "@/server/current";
import { sampleAdminLoginAllowed } from "@/domain/identity";
import { needsFreshCard } from "@/domain/approval";

export default async function MainPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const state = await currentState();
  const query = await searchParams;
  if (!state.user) {
    const issuer = process.env.ENJOYID_ISSUER;
    return (
      <main className="gate">
        <h1>DevForge</h1>
        <p>세션이 없습니다. 로그인과 로그아웃은 EnjoyID가 담당합니다.</p>
        {issuer ? <a href={issuer}>EnjoyID 로그인</a> : <p>운영 인증 설정이 없으면 들어갈 수 없습니다.</p>}
        {sampleAdminLoginAllowed(configFromEnv()) ? (
          <form action="/api/dev-session" method="post">
            <button className="primary" type="submit">개발 세션으로 화면 확인</button>
          </form>
        ) : null}
      </main>
    );
  }
  const fresh = needsFreshCard("normal", "exec|complete|0|", true);
  return (
    <main className="layout">
      <section className="chat">
        <div className="messages">
          <p>
            프로젝트{" "}
            <select aria-label="프로젝트" defaultValue={state.projects[0]?.id}>
              {state.projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </p>
          {state.messages.map((message) => (
            <article key={message.id} className="bubble">{message.body}</article>
          ))}
          {query.notice === "not-approval" ? <p>승인 문장은 결정이 아닙니다. 도구를 호출하지 않았습니다.</p> : null}
        </div>
        <article className="card" aria-label="승인 카드">
          <p>알파 · 문서 작성 · normal · 예상 상한 미확인</p>
          <p>{fresh ? "이 요청은 승인 전입니다." : "자동 승인 범위에 있습니다."}</p>
          <div className="actions">
            <button className="primary" type="button">승인</button>
            <button className="danger" type="button">거절</button>
          </div>
        </article>
        <form className="composer" action="/api/chat" method="post">
          <textarea name="body" aria-label="CTO에게 보내기" placeholder="CTO에게 말하기" />
          <button className="primary" type="submit">보내기</button>
        </form>
      </section>
      <aside className="rail">
        <h2>큐</h2>
        <p>실행 중 0 · 승인 대기 1</p>
        <p>승인 대기는 슬롯을 차지하지 않습니다.</p>
        <p><Link href="/settings">설정</Link></p>
      </aside>
    </main>
  );
}
