import { notFound } from "next/navigation";
import { adminAllowed, currentState } from "@/server/current";

const rows = [
  { name: "연결된 사용자 없음", groups: "0", status: "검색 결과 없음과 구분" },
];

export default async function AdminPage() {
  const state = await currentState();
  if (!state.user || !adminAllowed(state.user)) notFound();
  return (
    <main className="stack">
      <h1>관리</h1>
      <section className="panel">
        <h2>사용자</h2>
        <table className="admin-table">
          <thead><tr><th>이름</th><th>그룹</th><th>상태</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}><td>{row.name}</td><td>{row.groups}</td><td>{row.status}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="admin-cards">
          {rows.map((row) => (
            <article key={row.name} className="panel"><strong>{row.name}</strong><p>{row.status}</p></article>
          ))}
        </div>
        <p>통합사용자 검색은 중앙 API가 확인되기 전까지 미연결입니다.</p>
      </section>
      <section className="panel">
        <h2>그룹</h2>
        <p>중지와 삭제를 구분합니다. 빈 그룹만 삭제할 수 있습니다.</p>
      </section>
      <section className="panel">
        <h2>변경 이력</h2>
        <p>관리 이벤트만 표시합니다. 프로젝트 실행 이벤트는 여기에 없습니다.</p>
      </section>
    </main>
  );
}
