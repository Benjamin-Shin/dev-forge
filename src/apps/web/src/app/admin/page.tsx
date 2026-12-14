import { centralAdminGate, classifyCentralResponse, isLocalSession, readSsoConfig } from "@/domain/sso";
import { openJson } from "@/server/cookie-box";
import { currentState } from "@/server/current";
import { enjoyCall } from "@/server/enjoy-api";
import { startAdminMfa } from "@/server/handoff";
import { SESSION_COOKIE } from "@/server/http-cookie";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

/**
 * 이번 중앙 세션이 관리자이고 OTP가 끝난 경우에만 연다.
 *
 * @history
 * 2026-12-14 | 최초 작성 | 로컬 역할로 중앙 OTP를 우회하지 않음
 * 2026-12-14 | 안내를 shadcn Alert로 표시 | 권한 판정은 그대로
 */
export default async function AdminPage() {
  const state = await currentState();
  if (!state.user) redirect("/auth/login");
  if (state.centralAdmin === "mfa") {
    const sso = readSsoConfig(process.env);
    const jar = await cookies();
    const opened = sso.ok ? openJson<unknown>(jar.get(SESSION_COOKIE)?.value ?? "", sso.config.authSecret) : null;
    if (!sso.ok || !isLocalSession(opened)) redirect("/?notice=central_unavailable");
    const started = await startAdminMfa(sso.config, opened);
    if (started.kind === "redirect") redirect(started.handoffUrl);
    if (started.kind !== "recheck") redirect("/?notice=central_unavailable");
    const again = await enjoyCall({
      apiUrl: sso.config.apiUrl,
      path: "session/current",
      method: "GET",
      accessToken: opened.accessToken,
    });
    const central = classifyCentralResponse(again.status, again.body);
    const gate = central.kind === "ok" ? centralAdminGate(central) : "unavailable";
    if (gate !== "admin") {
      return (
        <main className="mx-auto w-full max-w-3xl px-4 py-8">
          <Alert>
            <AlertTitle>관리</AlertTitle>
            <AlertDescription>OTP 이후에도 중앙 관리자 권한이 확인되지 않았습니다.</AlertDescription>
          </Alert>
        </main>
      );
    }
    return adminReady();
  }
  if (state.centralAdmin !== "admin") {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <Alert>
          <AlertTitle>관리</AlertTitle>
          <AlertDescription>중앙 세션에서 관리자 권한이 확인되지 않았습니다. 로컬에 저장된 역할로는 열 수 없습니다.</AlertDescription>
        </Alert>
      </main>
    );
  }
  return adminReady();
}

function adminReady() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <Alert>
        <AlertTitle>관리</AlertTitle>
        <AlertDescription>이번 중앙 세션이 관리자이고 OTP가 끝나 있습니다. 사용자 검색과 역할 변경은 하지 않습니다.</AlertDescription>
      </Alert>
    </main>
  );
}
