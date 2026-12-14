import { redirect } from "next/navigation";
import { currentState } from "@/server/current";
import { defaultEvolutionMode } from "@/domain/evolution";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * 자가진화 모드와 아직 실행하지 않는 실험 화면을 보여 준다.
 *
 * @history
 * 2026-12-14 | shadcn 카드로 표시 | 실행 버튼은 근거가 없을 때 비활성
 */
export default async function EvolutionPage() {
  const state = await currentState();
  if (!state.user) redirect(state.notice ? `/?notice=${state.notice}` : "/");
  const mode = state.evolutionMode || defaultEvolutionMode();
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">자가진화</h1>
        <Badge variant="secondary">모드 {mode}</Badge>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>제안</CardTitle>
        </CardHeader>
        <CardContent className="leading-relaxed text-muted-foreground">관찰을 수동으로 시작하기 전에는 제안이 없습니다. 소스 쓰기와 외부 전송은 하지 않습니다.</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>실험</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Button type="button" className="h-10" disabled>실행</Button>
          <p className="leading-relaxed text-muted-foreground">격리 실행기가 없으면 미실행입니다. 반영 근거가 없으면 버튼을 사용할 수 없습니다.</p>
        </CardContent>
      </Card>
    </main>
  );
}
