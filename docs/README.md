# DevForge MDC v2.1 · 2026-12-14

v2의 16개 규칙에 identity와 user-groups를 추가했다. kernel, pages, workspace, approval-queue, observability의 권한 규칙을 개정했다. 나머지는 버전 표기만 갱신했다. .cursor/rules를 기존 동명 파일과 병합한다. Changes.diff는 v2 대비 변경이다.

운영 구현은 identity → account → 서버의 프로젝트 소유 검사 및 세션 종료 → 실행기 연동 순서로 진행한다. 실연동 명세와 시연 범위는 DevForge_EnjoyID_Integration_KO.md 참조. 인수 시나리오는 제품 구현 후 시험할 요구사항이다. D19 이후 사용자 그룹과 로컬 관리 화면은 적용하지 않는다.

- [devforge-agents.mdc](.cursor/rules/devforge-agents.mdc) · CTO 위임과 역할별 입출력 계약
- [devforge-approval-queue.mdc](.cursor/rules/devforge-approval-queue.mdc) · 승인 범위와 작업 큐의 동시성
- [devforge-budget.mdc](.cursor/rules/devforge-budget.mdc) · 모델 사용량과 비용 상한
- [devforge-code-intelligence.mdc](.cursor/rules/devforge-code-intelligence.mdc) · 심볼 인덱스와 변경 영향 분석
- [devforge-context.mdc](.cursor/rules/devforge-context.mdc) · 역할별 입력 선별과 전송 제한
- [devforge-evidence.mdc](.cursor/rules/devforge-evidence.mdc) · 완료 기준과 산출물 추적
- [devforge-execution.mdc](.cursor/rules/devforge-execution.mdc) · 실행 상태와 중복 방지
- [devforge-identity.mdc](.cursor/rules/devforge-identity.mdc) · EnjoyID 인증과 통합사용자 API · P0
- [devforge-kernel.mdc](.cursor/rules/devforge-kernel.mdc) · 실행 경계와 데이터 소유권
- [devforge-memory.mdc](.cursor/rules/devforge-memory.mdc) · 대화 기억과 작업 기억의 분리
- [devforge-models.mdc](.cursor/rules/devforge-models.mdc) · 공급자·전송·과금 경로와 전환 조건
- [devforge-observability.mdc](.cursor/rules/devforge-observability.mdc) · 실행 이벤트와 상태 관제
- [devforge-orchestration.mdc](.cursor/rules/devforge-orchestration.mdc) · 목표 분해와 작업 의존성
- [devforge-pages.mdc](.cursor/rules/devforge-pages.mdc) · 메인과 사용자 설정의 정보 구조
- [devforge-patch.mdc](.cursor/rules/devforge-patch.mdc) · 변경안 검토와 충돌·복원
- [devforge-recovery.mdc](.cursor/rules/devforge-recovery.mdc) · 체크포인트와 중단 복구
- [devforge-account.mdc](../.cursor/rules/devforge-account.mdc) · 계정과 프로젝트 구분 · P0
- [devforge-workspace.mdc](.cursor/rules/devforge-workspace.mdc) · 프로젝트 폴더의 권한과 변경 경계