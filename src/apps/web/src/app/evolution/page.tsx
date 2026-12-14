import { redirect } from "next/navigation";
import { currentState } from "@/server/current";
import { defaultEvolutionMode } from "@/domain/evolution";

export default async function EvolutionPage() {
  const state = await currentState();
  if (!state.user) redirect(state.notice ? `/?notice=${state.notice}` : "/");
  const mode = state.evolutionMode || defaultEvolutionMode();
  return (
    <main className="stack">
      <h1>자가진화</h1>
      <p className="badge">모드 {mode}</p>
      <section className="panel">
        <h2>제안</h2>
        <p>관찰을 수동으로 시작하기 전에는 제안이 없습니다. 소스 쓰기와 외부 전송은 하지 않습니다.</p>
      </section>
      <section className="panel">
        <h2>실험</h2>
        <button className="primary" type="button" disabled>실행</button>
        <p>격리 실행기가 없으면 미실행입니다. 반영 근거가 없으면 버튼을 사용할 수 없습니다.</p>
      </section>
    </main>
  );
}
