import { NextResponse } from "next/server";
import { currentState } from "@/server/current";
import { sameOrigin } from "@/server/origin";

export async function POST(request: Request) {
  const state = await currentState();
  if (!state.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const form = await request.formData();
  const text = String(form.get("body") ?? "");
  const notice = text.trim() === "승인" ? "not-approval" : "received";
  return NextResponse.redirect(sameOrigin(request, `/?notice=${notice}`), 303);
}
