import { NextResponse } from "next/server";
import { sameOrigin } from "@/server/origin";

export async function POST(request: Request) {
  const form = await request.formData();
  if (form.get("csrf") !== "local") return NextResponse.json({ error: "csrf" }, { status: 403 });
  const response = NextResponse.redirect(sameOrigin(request, "/?central=unconfirmed"), 303);
  response.cookies.set("devforge_fake", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  const end = process.env.ENJOYID_LOGOUT_URL;
  if (!end) return response;
  const remote = NextResponse.redirect(end, 303);
  remote.cookies.set("devforge_fake", "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0 });
  return remote;
}
