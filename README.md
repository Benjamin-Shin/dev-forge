# DevForge

프로젝트 대화의 CTO, 그룹 권한, 승인, 모델 경로를 다루는 커널입니다. 앱은 `src/apps/web` 하나입니다.

## 로컬에서 테스트

```bash
cd src
yarn install
yarn workspace @devforge/web test
```

테스트는 가짜 전송, 가짜 CLI, 인프로세스 도구, 주입한 CPU·메모리, 가짜 EnjoyID를 사용합니다. 실제 모델 API, 공식 CLI, 외부 MCP, 운영 EnjoyID는 호출하지 않습니다.

## 화면

PostgreSQL과 EnjoyID 등록 정보가 있어야 운영 로그인이 됩니다. 설정이 없으면 샘플 관리자로 들어갈 수 없고, 화면은 EnjoyID 진입점만 보여 줍니다.

개발 중에 배치만 보려면 `src/apps/web`에서 `ALLOW_FAKE_AUTH=1`을 주고 `yarn dev`를 실행한 뒤 브라우저에서 `devforge_fake=user` 쿠키를 둡니다. 이 값은 `NODE_ENV=production`에서 무시됩니다.

- `/` 대화, 승인 카드, 읽기 전용 큐
- `/settings` 모델 순서, 작업 폴더, DESIGN.md, 정책, PC 슬롯
- `/admin` ADMIN만. 일반 사용자는 404
- `/evolution` 기본 모드는 off. 실행 버튼은 근거가 생기기 전까지 꺼져 있습니다

채팅에 "승인"이라고 적어도 도구는 호출되지 않습니다. payment와 delete에는 자동 승인 스위치가 없습니다.

## 워커

```bash
yarn workspace @devforge/web worker
```

웹 요청과 같은 패키지에서 돕니다. 브라우저를 닫아도 이 프로세스는 따로 남아 있습니다.

## 아직 실행하지 않는 것

EnjoyID 통합사용자 검색의 실제 계약, 격리 평가 실행, 외부 릴리스 영수증, 모델 호출은 연결 전입니다. 자가진화 관찰 API는 합성 범위의 제안만 만들고 파일을 쓰지 않습니다.
