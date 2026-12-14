# DevForge 2.1 · 프런트엔드 구현 지침

이 폴더는 디자인 참조용이다. 기존 프로젝트의 AGENTS.md를 덮어쓰지 않는다. 구현할 화면의 HTML과 관련 규칙만 읽어 컨텍스트를 절약한다.

## 작업 순서

1. design/screens.json에서 route에 해당하는 path와 key를 찾고 screens/{key}.html의 한국어 문구, 정보 순서와 DOM을 확인한다.
2. design/tokens.json에서 기본값을 가져온다. 누락된 값과 반응형 예외는 design/reference.css 및 원본 컴포넌트의 인라인 스타일을 대조한다. 아이콘은 HTML 내부 SVG를 참조한다.
3. .cursor/rules의 pages, identity, user-groups는 동작과 권한 설계 기준이다. 인증 작업에는 DevForge_EnjoyID_Integration_KO.md를 추가로 읽는다. 전체 MDC 18개는 별도 v2.1 설계 패키지를 사용한다.
4. 대상 Next.js 프로젝트의 기존 구조와 TypeScript 타입을 우선 사용한다. HTML을 컴포넌트로 분리하고 이벤트와 상태를 React로 작성한다. 시안의 전역 변수, innerHTML, 문자형 이벤트 핸들러, mock 사용자, 브라우저 권한 저장, hash 라우팅을 제품에 옮기지 않는다.
5. 시각 비교에는 DevForge_Gallery.html, 클릭 동선에는 DevForge_Reference.html을 사용한다. 둘은 독립 실행 파일이다. 정적 화면은 읽기 전용이며 샘플 데이터만 담는다.

## 권장 컴포넌트 경계

| 경로 | 화면 파일 key | 컴포넌트와 역할 |
|---|---|---|
| 공통 | account, signed-out | AppHeader, ProjectSwitcher, EnjoyIdMenu, SignedOutGate. 중앙 인증만 사용 |
| / | main, approval | Conversation, ApprovalCard, ApprovalInbox, Composer, ExecutionRail. 동일 요청 ID에 한 번만 결정 |
| / | workspace, editor | WorkspaceBrowser, FileEditor, ChangeReview. 검토 전 원본 쓰기 금지 |
| /settings | settings | ModelPolicy, RouteOrder, WorkspaceBinding, AgentPolicy, PcSlots. 설정 초안은 저장 전 격리 |
| /admin | users, directory | AccessSummary, UserTable, DirectorySearch, UserAccessDialog. 중앙 조회와 로컬 권한 분리 |
| /admin | groups, group-edit, audit | GroupList, GroupEditor, AdminAudit. 권한 합집합, 중지와 삭제 구분 |

## 구현 조건

- 첫 화면은 대화와 승인에 우선순위를 둔다. 기존 상단 바, 우측 실행 요약, 하단 입력창을 유지한다. 새 왼쪽 내비게이션이나 홍보용 영역을 넣지 않는다.
- 980px 이하에서 우측 요약은 버튼으로 연다. 720px 이하에서 관리자 목록은 카드로, 700px 이하에서 공급자는 한 열로, 620px 이하에서 작업 화면은 한 열로 전환한다. 390px 이하는 로고 심벌을 남긴다.
- 사용자와 그룹은 DevForge 권한 단위다. WorkGroup은 프로젝트다. 관리자 여부가 프로젝트 열람 권한을 부여하지 않는다. 숨긴 메뉴와 별개로 서버 조회·변경·작업 실행 때마다 권한을 확인한다.
- 운영용 인증은 EnjoyID에 위임한다. 시안의 로그인 시연 버튼은 실제 세션 시작·종료 동선으로 대체한다. 중앙 API 미연결을 성공으로 표시하지 않는다.
- 색만으로 상태를 구분하지 않는다. 아이콘 버튼에는 한국어 접근성 이름을 제공한다. 모달은 초점 이동·복귀와 Escape를 지원한다. 예시 대비가 부족하면 WCAG AA 기준을 우선한다.
- 아직 구현되지 않은 목표 진행률, 상세 Diff, 검증 근거, 복구 상태, 예산 원장과 중앙 API는 예정 기능이다. 실제 데이터가 없을 때는 미연결·미확인·미실행을 구분한다.

## 완료 검사

- 1440×960, 1024×768, 390×844 및 360×800에서 페이지 가로 넘침과 승인·저장 버튼 가림을 점검한다.
- 프로젝트 변경 후 다른 대화와 승인 노출이 없는지, 설정 취소·저장 후 기존 대화가 유지되는지 확인한다.
- 관리자 사용자 연결 → 복수 그룹 선택 → 그룹 중지 → 유효 프로젝트 재계산을 확인한다. 일반 사용자의 /admin 직접 접근을 차단한다.
- 키보드 탐색, 빈 결과, 권한 없음, 충돌, 네트워크 장애 상태를 검증한다. 실행한 테스트와 미실행 항목을 구분해 보고한다.
