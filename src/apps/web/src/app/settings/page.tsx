import { redirect } from "next/navigation";
import { currentState } from "@/server/current";
import { readSpeechForm } from "@/server/speech";

/**
 * 현재 사용자의 모델, 프로젝트, 이 PC 설정을 보여 준다.
 *
 * @history
 * 2026-12-14 | 활성 작업 규칙 목록 | 이 계정의 프로젝트 규칙만 표시
 * 2026-12-14 | Smith 표기 적용 | AI 파트너의 사용자용 이름 통일
 */
export default async function SettingsPage() {
  const state = await currentState();
  if (!state.user) redirect(state.notice ? `/?notice=${state.notice}` : "/");
  const speech = readSpeechForm();
  return (
    <main className="stack">
      <section className="panel">
        <h1>내 모델</h1>
        <div className="providers">
          <label>Smith 모델 연결 방식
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
            <label>구분
              <select name="classification" defaultValue={project.classification}>
                <option value="company">회사</option>
                <option value="personal">개인</option>
              </select>
            </label>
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
              <p>payment, delete, rule.activate에는 자동 승인 스위치가 없습니다.</p>
            </fieldset>
            <button className="primary" type="submit">저장</button>
            <h4>활성 작업 규칙</h4>
            <ul>
              {state.workingRules.filter((rule) => rule.workGroupId === project.id && rule.status === "active").map((rule) => (
                <li key={rule.id}>{rule.scope === "project" ? "프로젝트" : "계정"} · {rule.body}</li>
              ))}
            </ul>
            {state.workingRules.some((rule) => rule.workGroupId === project.id && rule.status === "active") ? null : <p>활성 작업 규칙이 없습니다.</p>}
          </form>
        ))}
      </section>
      <section className="panel">
        <h2>이 PC</h2>
        <label>실행기 슬롯
          <input name="slots" type="number" min={1} defaultValue={1} />
        </label>
        <form action="/api/voice/settings" method="post">
          <h3>음성</h3>
          <p>STT와 TTS는 Smith 모델 순서와 따로 둡니다. 주소는 이 PC의 OpenAI 호환 로컬 주소입니다.</p>
          <label>STT 주소
            <input name="sttUrl" defaultValue={speech.sttUrl} placeholder="http://127.0.0.1:8080" aria-label="STT 주소" />
          </label>
          <label>STT 모델
            <input name="sttModel" defaultValue={speech.sttModel} aria-label="STT 모델" />
          </label>
          <label>TTS 주소
            <input name="ttsUrl" defaultValue={speech.ttsUrl} placeholder="http://127.0.0.1:8081" aria-label="TTS 주소" />
          </label>
          <label>TTS 모델
            <input name="ttsModel" defaultValue={speech.ttsModel} aria-label="TTS 모델" />
          </label>
          <button className="primary" type="submit">음성 저장</button>
        </form>
      </section>
    </main>
  );
}
