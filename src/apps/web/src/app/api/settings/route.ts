import { NextResponse } from "next/server";
import { currentState } from "@/server/current";
import { resolveInside } from "@/domain/workspace";
import { sameOrigin } from "@/server/origin";

export async function POST(request: Request) {
  const state = await currentState();
  if (!state.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData();
  const folder = String(form.get("folder") ?? "");
  if (folder) {
    const check = resolveInside(folder, ".");
    if (!check.ok && check.reason === "protected") {
      return NextResponse.json({ error: "path" }, { status: 400 });
    }
  }
  return NextResponse.redirect(sameOrigin(request, "/"), 303);
}
