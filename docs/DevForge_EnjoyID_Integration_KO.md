# DevForge 2.1 · EnjoyID 연동 및 관리 화면

[관리 콘솔](https://devforge-studio-7x4.useobi.chatgpt.site/admin) · [메인](https://devforge-studio-7x4.useobi.chatgpt.site/)

## 현재 배포와 목표 구분

현재 배포된 정적 시안은 가상 사용자만 사용한다. 실제 인증을 제공하는 서비스로 사용하지 않는다. 제품은 한 계정의 프로젝트 대화와 설정만 둔다. 사용자·그룹 관리 화면은 만들지 않는다.

| 화면 | 시연 방법 | 운영 요건 |
|---|---|---|
| 공통 상단 | EnjoyID 로그인·로그아웃 | 등록된 중앙 로그인·종료 동선과 세션 폐기 |
| 메인 | 프로젝트 전환. 이름 옆에 회사 또는 개인이 보인다 | ownerDirectoryId가 세션 account.id인 프로젝트만 |
| 설정 | 프로젝트 구분을 회사 또는 개인으로 저장 | 구분 변경은 승인을 만료하지 않음 |

## 확인한 기존 코드

- [EnjoySSO 아키텍처](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/docs/architecture.md)에서 중앙 인증, 서비스별 클라이언트와 콜백, issuer + subject 매핑, 로그아웃 범위 분리를 확인했다.
- [AccessController](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/apps/api/src/access.controller.ts)의 me는 관리 포털 관리자 역할 확인용이다. 일반 사용자 검색 API로 사용하지 않는다.
- [AppModule](https://github.com/Benjamin-Shin/enjoy-sso/blob/main/apps/api/src/app.module.ts)에서 통합 디렉터리 검색 계약은 확인하지 못했다. 별도 운영 API의 존재 여부는 미확정이다.

## DevForge 내부 범위

세션은 중앙 account.id로 프로젝트를 연다. 사용자 검색, 역할 변경, 그룹 연결 API는 두지 않는다. 중앙 사용자 삭제와 비밀번호 변경도 제공하지 않는다. 프로젝트 구분 저장은 그 account.id가 소유한 프로젝트만 허용한다.

## 실연동 체크리스트

1. DevForge 전용 등록 정보, issuer, 로그인·콜백·종료·복귀 주소, 중앙 종료 범위를 확인한다. PC 설치형 주소와 호스팅 시안 주소를 구분한다.
2. 디렉터리 검색·단건 조회 사양, 읽기 권한, 식별자 매핑, 상태 변경 전달과 호출 제한을 확인한다. 비밀키는 서버에만 설정한다.
3. 중앙 세션의 관리자 Role 필드가 확인되기 전에는 입장을 넓히지 않는다. 다른 account.id의 프로젝트 조회, 구분 변경, 중앙 장애, 로그아웃을 확인한다.
4. 운영에서 샘플 인증과 브라우저 권한 저장을 제거하고 서버 세션과 DB를 사용한다. 운영 전 권한 확대 0건과 철회 후 무단 실행 0건을 확인한다.
