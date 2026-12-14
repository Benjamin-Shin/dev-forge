import type { Metadata, Viewport } from "next";
import "@fontsource/noto-sans-kr/400.css";
import "@fontsource/noto-sans-kr/500.css";
import "@fontsource/noto-sans-kr/600.css";
import "@fontsource/noto-sans-kr/700.css";
import "./globals.css";
import { currentState } from "@/server/current";
import { safeNextPath } from "@/domain/sso";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { BrandLogo, BrandMark } from "@/ui/brand";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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

function NavLink({ href, current, children }: { href: string; current?: "page"; children: string }) {
  return (
    <Button asChild variant="ghost" className={cn("h-9 text-[#f5f7fb]/80 hover:bg-white/10 hover:text-white", current === "page" && "bg-[#b29aff]/25 text-white")}>
      <Link href={href} aria-current={current}>{children}</Link>
    </Button>
  );
}

/**
 * 로그인 상태의 상단 메뉴를 그린다.
 *
 * @history
 * 2026-12-14 | 관리 링크 제거 | 로컬 사용자·그룹 화면을 두지 않음
 * 2026-12-14 | 로고와 현재 메뉴 | 파비콘 색의 상단과 워드마크
 * 2026-12-14 | 세션 없을 때 로그인 링크 | 랜딩과 같은 EnjoyID 진입점
 * 2026-12-14 | 중앙 관리자일 때만 관리 링크 | OTP가 필요하면 그 화면에서 핸드오프
 * 2026-12-14 | 본문 글꼴을 Noto Sans KR로 변경 | 한글 가독성
 * 2026-12-14 | 상단을 shadcn Button으로 교체 | 화면 컴포넌트를 한 체계로 맞춤
 * 2026-12-14 | 세션 없을 때 EnjoyID 로그인 버튼 | 설정 확인 전에 통합인증 진입을 숨기지 않음
 * 2026-12-14 | 로그인 링크를 일반 앵커로 변경 | 라우트 리다이렉트를 브라우저가 따라가게 함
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
    <html lang="ko" className="font-sans">
      <body>
        <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center gap-3 border-b border-[#120a22] bg-[#241747] px-4 py-2 text-[#f5f7fb] max-[390px]:px-3">
          <Link href="/" className="flex items-center" aria-label="DevForge">
            <BrandMark className="hidden size-8 max-[390px]:block" />
            <BrandLogo tone="dark" className="block h-11 w-auto max-[390px]:hidden" />
          </Link>
          <nav aria-label="메뉴" className="ml-auto flex flex-wrap items-center justify-end gap-1.5 max-[390px]:w-full max-[390px]:justify-start">
            {state.user ? (
              <>
                <NavLink href="/" current={navCurrent(pathname, "/")}>대화</NavLink>
                <NavLink href="/settings" current={navCurrent(pathname, "/settings")}>설정</NavLink>
                <NavLink href="/evolution" current={navCurrent(pathname, "/evolution")}>진화</NavLink>
                {state.centralAdmin === "admin" || state.centralAdmin === "mfa" ? <NavLink href="/admin" current={navCurrent(pathname, "/admin")}>관리</NavLink> : null}
                {state.user.displayName ? <span className="max-w-40 truncate px-1 text-sm text-[#f5f7fb]/70">{state.user.displayName}</span> : null}
                <form action="/api/logout" method="post" className="flex flex-wrap justify-end gap-1.5 max-[390px]:w-full">
                  <input type="hidden" name="csrf" value={state.csrf ?? ""} />
                  <Button type="submit" name="scope" value="service" variant="outline" className="h-9 border-white/25 bg-transparent text-[#f5f7fb] hover:bg-white/10 hover:text-white">서비스 로그아웃</Button>
                  <Button type="submit" name="scope" value="central" variant="outline" className="h-9 border-white/25 bg-transparent text-[#f5f7fb] hover:bg-white/10 hover:text-white">EnjoyID 로그아웃</Button>
                </form>
              </>
            ) : (
              <Button asChild variant="outline" className="h-9 border-white/25 bg-transparent text-[#f5f7fb] hover:bg-white/10 hover:text-white">
                <a href="/auth/login">EnjoyID 로그인</a>
              </Button>
            )}
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
