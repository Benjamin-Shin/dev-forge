import { NextResponse } from "next/server";
import { sampleAdminLoginAllowed } from "@/domain/identity";
import { configFromEnv } from "@/server/current";
import { sameOrigin } from "@/server/origin";

export async function POST(request: Request) {
  if (!sampleAdminLoginAllowed(configFromEnv())) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const response = NextResponse.redirect(sameOrigin(request, "/"), 303);
  response.cookies.set("devforge_fake", "user", { httpOnly: true, sameSite: "lax", path: "/" });
  return response;
}
