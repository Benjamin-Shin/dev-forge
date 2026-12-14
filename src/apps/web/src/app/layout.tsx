import type { Metadata } from "next";
import "./globals.css";
import { currentState } from "@/server/current";
import Link from "next/link";

export const metadata: Metadata = { title: "DevForge", description: "CTO 대화와 승인" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const state = await currentState();
  return (
    <html lang="ko">
      <body>
        <header className="app">
          <strong aria-label="DevForge">DF</strong>
          <span className="wordmark">DevForge</span>
          <nav>
            {state.user ? (
              <>
                <Link href="/">대화</Link>
                <Link href="/settings">설정</Link>
                {state.user.role === "ADMIN" ? <Link href="/admin">관리</Link> : null}
                <Link href="/evolution">진화</Link>
                <form action="/api/logout" method="post">
                  <input type="hidden" name="csrf" value="local" />
                  <button className="ghost" type="submit">로그아웃</button>
                </form>
              </>
            ) : (
              <span>EnjoyID</span>
            )}
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
