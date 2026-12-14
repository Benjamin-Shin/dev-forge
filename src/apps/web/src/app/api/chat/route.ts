import { NextResponse } from "next/server";
import { apiSession, attachSession } from "@/server/current";
import { sameOrigin } from "@/server/origin";

export async function POST(request: Request) {
  const gate = await apiSession(request, true);
  if (!gate.ok) return gate.response;
  const form = await request.formData();
  const text = String(form.get("body") ?? "");
  const notice = text.trim() === "승인" ? "not-approval" : "received";
  return attachSession(NextResponse.redirect(sameOrigin(request, `/?notice=${notice}`), 303), request, gate);
}
