# DevForge AI 디자인 참조 · v2.1

압축 해제 후 DevForge_Gallery.html을 브라우저로 열면 12개 화면을 데스크톱과 모바일로 비교할 수 있다. DevForge_Reference.html은 샘플 전용 클릭 시안이다. 새로고침·브라우저 저장 제한에 따라 상태가 달라질 수 있다. 실제 폴더 연결은 비활성화했다.

## Codex에 전달할 요청

> docs/ui-reference/AGENTS.md를 읽고 design/screens.json에서 해당 화면을 찾아 구현해줘. 레이아웃은 screens의 HTML, 스타일은 design/tokens.json과 reference.css, 인증과 접근 범위는 첨부한 MDC를 기준으로 해줘. 기존 Next.js 구조를 유지하고 샘플 인증은 이식하지 마. 데스크톱과 모바일에서 검증하고 미연동 항목을 알려줘.

프로젝트에 docs/ui-reference/를 만든 뒤 이 패키지의 내용을 넣는다. 기존 루트 AGENTS.md는 유지한다. Cursor 자동 적용을 원하면 devforge-ui-reference.mdc만 프로젝트 루트 .cursor/rules에 복사하고 파일 내 참조 패키지 루트를 docs/ui-reference로 지정한다.

디자인 출처는 DevForge 배포 버전 4다. 화면 HTML은 해당 시안의 샘플 상태를 렌더링한 참조본이다. 별도 파일에 인라인 CSS·JS를 포함해 외부 네트워크 없이 볼 수 있도록 구성했다. 실제 운영 서비스의 구현 완료를 뜻하지 않는다.
