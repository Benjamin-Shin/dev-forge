import { NextResponse } from "next/server";
import { isProjectClassification } from "@/domain/access";
import { apiSession, attachSession } from "@/server/current";
import { resolveInside } from "@/domain/workspace";
import { sameOrigin } from "@/server/origin";
import { saveProjectClassification } from "@/server/users";

/**
 * 프로젝트 설정을 받는다.
 *
 * @history
 * 2026-12-14 | 회사·개인 구분 저장 | 구분 변경은 승인을 만료하지 않음
 */
export async function POST(request: Request) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const form = await request.formData();
  const classification = String(form.get("classification") ?? "");
  const workGroupId = String(form.get("workGroupId") ?? "");
  if (gate.state.user?.directoryId && workGroupId && isProjectClassification(classification)) {
    const saved = await saveProjectClassification(gate.state.user.directoryId, workGroupId, classification);
    if (!saved) return NextResponse.json({ error: "project" }, { status: 403 });
  }
  const folder = String(form.get("folder") ?? "");
  if (folder) {
    const check = resolveInside(folder, ".");
    if (!check.ok && check.reason === "protected") {
      return NextResponse.json({ error: "path" }, { status: 400 });
    }
  }
  return attachSession(NextResponse.redirect(sameOrigin(request, "/"), 303), request, gate);
}
