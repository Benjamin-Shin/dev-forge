# DevForge 2.1 · EnjoyID 연동 및 관리 화면

[관리 콘솔](https://devforge-studio-7x4.useobi.chatgpt.site/admin) · [메인](https://devforge-studio-7x4.useobi.chatgpt.site/)

## 현재 배포와 목표 구분

현재 배포된 정적 시안은 가상 사용자만 사용한다. 실제 인증·관리 권한을 제공하는 서비스로 사용하지 않는다. 기존 v2 화면 검토안에서 사용자 경로 두 개를 유지하고 관리자 경로 한 개를 추가한다. 이전 버전의 나머지 관제·계획 화면은 별도 과제다.

| 화면 | 시연 방법 | 운영 요건 |
|---|---|---|
| 공통 상단 | 우측 ‘우’ → EnjoyID 로그아웃 시연 → 로그인 시연 | 등록된 중앙 로그인·종료 동선과 세션 폐기 |
| 사용자 | 사용자 연결 → 정현우 검색 → 선택 → 그룹 체크 → 저장 | 통합사용자 조회 후 중앙 식별자 재검증 |
| 사용자 상세 | 권한 편집 → 복수 그룹 선택 → 접근 범위 확인 | 활성 상태, 관리자 보호, 실시간 권한 무효화 |
| 그룹 | 그룹 만들기 → 이름, 프로젝트, 소속 사용자 선택 → 저장 | 연결 테이블과 서버의 프로젝트 필터 |
| 그룹 중지 | 편집 → 중지 → 사용자별 유효 접근 확인 | 잔존 그룹이 주는 권한만 유지 |
| 변경 이력 | 시연에서 저장된 작업 확인 | 서버의 변경 전후 감사 기록 및 읽기 권한 통제 |

## 확인한 기존 코드

- [EnjoySSO 아키텍처](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/docs/architecture.md)에서 중앙 인증, 서비스별 클라이언트와 콜백, issuer + subject 매핑, 로그아웃 범위 분리를 확인했다.
- [AccessController](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/apps/api/src/access.controller.ts)의 me는 관리 포털 관리자 역할 확인용이다. 일반 사용자 검색 API로 사용하지 않는다.
- [AppModule](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/apps/api/src/app.module.ts)에서 통합 디렉터리 검색 계약은 확인하지 못했다. 별도 운영 API의 존재 여부는 미확정이다.

## 제안한 DevForge 내부 API

아래 경로는 DevForge 서버가 구현할 계약이다. EnjoyID 운영 경로가 아니다.

| 메서드와 경로 | 내용 |
|---|---|
| GET /api/session | 현재 사용자와 유효 프로젝트, 관리 가능 여부 |
| GET /api/admin/directory?q=&cursor= | 서버가 통합사용자 검색을 대행 |
| GET, POST /api/admin/users | 서비스 사용자 목록 및 directoryId 기반 연결 |
| PATCH /api/admin/users/{id} | status, role, groupIds, version |
| GET, POST /api/admin/groups | 그룹 조회 및 생성 |
| PATCH /api/admin/groups/{id} | name, status, userIds, projectIds, version |
| DELETE /api/admin/groups/{id} | 중지된 빈 그룹 삭제 |
| GET /api/admin/audit | 변경 이력 페이지 조회 |

모든 관리 API는 서버에서 ADMIN을 확인한다. 변경 요청은 CSRF와 중복 제출을 방어하고 변경 전후 권한을 기록한다. 중앙 사용자 삭제와 비밀번호 변경 API는 제공하지 않는다.

## 실연동 체크리스트

1. DevForge 전용 등록 정보, issuer, 로그인·콜백·종료·복귀 주소, 중앙 종료 범위를 확인한다. PC 설치형 주소와 호스팅 시안 주소를 구분한다.
2. 디렉터리 검색·단건 조회 사양, 읽기 권한, 식별자 매핑, 상태 변경 전달과 호출 제한을 확인한다. 비밀키는 서버에만 설정한다.
3. 최초 관리자 지정과 이관 리허설 후 권한 차이를 확인한다. 두 일반 사용자와 관리자 한 명으로 그룹 합산·철회·중복·중앙 장애·로그아웃 테스트를 수행한다.
4. 운영에서 샘플 인증과 브라우저 권한 저장을 제거하고 서버 세션과 DB를 사용한다. 운영 전 권한 확대 0건과 철회 후 무단 실행 0건을 확인한다.
