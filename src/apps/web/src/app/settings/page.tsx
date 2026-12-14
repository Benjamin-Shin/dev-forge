import { redirect } from "next/navigation";
import { currentState } from "@/server/current";

export default async function SettingsPage() {
  const state = await currentState();
  if (!state.user) redirect("/");
  return (
    <main className="stack">
      <section className="panel">
        <h1>내 모델</h1>
        <div className="providers">
          <label>CTO 전송
            <select name="cto" defaultValue="official-cli">
              <option value="official-cli">공식 CLI 우선</option>
              <option value="api">API 우선</option>
            </select>
          </label>
          <label>환경변수 이름
            <input name="env" defaultValue="XAI_API_KEY" aria-label="환경변수 이름" />
          </label>
        </div>
        <p>키 값은 받지 않습니다. 사용량이 확인되지 않으면 미확인으로 표시합니다.</p>
      </section>
      <section className="panel">
        <h2>내 프로젝트</h2>
        {state.projects.map((project) => (
          <form key={project.id} action="/api/settings" method="post">
            <input type="hidden" name="workGroupId" value={project.id} />
            <h3>{project.name}</h3>
            <label>작업 폴더
              <input name="folder" defaultValue={state.folder} placeholder="실행기에서 확인한 경로" />
            </label>
            <label>설계원칙 DESIGN.md
              <textarea name="design" defaultValue={state.designBody} rows={4} />
            </label>
            <label>큐
              <select name="queue" defaultValue={state.queueMode}>
                <option value="sequential">순차</option>
                <option value="parallel">병렬</option>
              </select>
            </label>
            <fieldset>
              <legend>정책</legend>
              <label><input type="checkbox" name="autoNormal" /> normal 자동 승인</label>
              <p>payment와 delete에는 자동 승인 스위치가 없습니다.</p>
            </fieldset>
            <button className="primary" type="submit">저장</button>
          </form>
        ))}
      </section>
      <section className="panel">
        <h2>이 PC</h2>
        <label>실행기 슬롯
          <input name="slots" type="number" min={1} defaultValue={1} />
        </label>
      </section>
    </main>
  );
}
