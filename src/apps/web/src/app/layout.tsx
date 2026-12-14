import type { Metadata, Viewport } from "next";
import "./globals.css";
import { currentState } from "@/server/current";
import { readSsoConfig, safeNextPath } from "@/domain/sso";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BrandLogo, BrandMark } from "@/ui/brand";

export const metadata: Metadata = { title: "DevForge | 내 프로젝트를 위한 AI 파트너 Smith", description: "혼자 시작한 일도, 함께 고민하면 길이 보이니까. 기획안부터 코드까지, 다음에 할 일을 함께 찾는 AI 파트너 Smith(스미스)를 준비합니다. 현재 개발 중인 프리뷰이며 AI 모델 실행은 연결 전입니다." };
export const viewport: Viewport = { themeColor: "#241747" };

/**
 * 요청 경로가 이 메뉴와 같은 화면인지 본다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 상단 메뉴의 현재 화면 표시
 */
function navCurrent(pathname: string, href: string): "page" | undefined {
  const path = pathname.split("?")[0] || "/";
  if (href === "/") return path === "/" ? "page" : undefined;
  return path === href || path.startsWith(`${href}/`) ? "page" : undefined;
}

/**
 * 로그인 상태의 상단 메뉴를 그린다.
 *
 * @history
 * 2026-12-14 | 관리 링크 제거 | 로컬 사용자·그룹 화면을 두지 않음
 * 2026-12-14 | 로고와 현재 메뉴 | 파비콘 색의 상단과 워드마크
 * 2026-12-14 | 세션 없을 때 로그인 링크 | 랜딩과 같은 EnjoyID 진입점
 * 2026-12-14 | 중앙 관리자일 때만 관리 링크 | OTP가 필요하면 그 화면에서 핸드오프
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const state = await currentState();
  const headerList = await headers();
  const requestedPath = headerList.get("x-pathname");
  if (state.refresh) {
    redirect(`/auth/continue?next=${encodeURIComponent(safeNextPath(requestedPath))}`);
  }
  if (state.notice && state.clear) redirect(`/auth/expired?notice=${state.notice}`);
  const pathname = requestedPath ?? "/";
  return (
    <html lang="ko">
      <body>
        <header className="app">
          <Link href="/" className="brand" aria-label="DevForge">
            <BrandMark className="brand-mark" />
            <BrandLogo tone="dark" className="brand-logo" />
          </Link>
          <nav aria-label="메뉴">
            {state.user ? (
              <>
                <Link href="/" aria-current={navCurrent(pathname, "/")}>대화</Link>
                <Link href="/settings" aria-current={navCurrent(pathname, "/settings")}>설정</Link>
                <Link href="/evolution" aria-current={navCurrent(pathname, "/evolution")}>진화</Link>
                {state.centralAdmin === "admin" || state.centralAdmin === "mfa" ? <Link href="/admin" aria-current={navCurrent(pathname, "/admin")}>관리</Link> : null}
                {state.user.displayName ? <span className="account">{state.user.displayName}</span> : null}
                <form action="/api/logout" method="post">
                  <input type="hidden" name="csrf" value={state.csrf ?? ""} />
                  <button className="ghost" name="scope" value="service" type="submit">서비스 로그아웃</button>
                  <button className="ghost" name="scope" value="central" type="submit">EnjoyID 로그아웃</button>
                </form>
              </>
            ) : readSsoConfig(process.env).ok ? (
              <Link href="/auth/login">EnjoyID 로그인</Link>
            ) : (
              <span className="session-label">세션 없음</span>
            )}
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
