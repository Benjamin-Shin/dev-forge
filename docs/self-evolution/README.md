# DevForge Self-Evolution 1.0

DevForge v2.1의 선택 확장 설계다. 기존 프로젝트의 docs/self-evolution/ 아래에 압축을 푼다. 기존 MDC나 AGENTS.md를 덮어쓰지 않는다. 통합본은 전체 검토용이며 rules 폴더의 8개 MDC는 작업별 AI 참조용이다. alwaysApply는 false다. 도구가 자동으로 읽는다고 가정하지 말고 필요한 파일을 지시문에 명시한다.

## Codex에 전달할 첫 작업

> 기존 v2.1의 kernel, workspace, approval-queue, budget 규칙과 docs/self-evolution/rules/devforge-evolution.mdc, devforge-inspection.mdc를 읽어라. 첫 단계는 관찰 모드에 한정한다. 합성 실행 기록에서 중복 컨텍스트 후보를 한 건만 등록하는 설계와 테스트를 작성하라. 분석 대상 소스 변경, 실제 모델 호출, 운영 DB 쓰기, 테스트 명령 실행, 배포를 수행하지 마라. 미실행 항목을 보고하라.

## 예제

examples/experiment.json은 DTO 참고 자료다. 가짜 해시와 가상 수치를 사용하며 승인 권한이 없다. 실제 과제는 별도 보류 세트와 운영자 승인이 필요하다.
