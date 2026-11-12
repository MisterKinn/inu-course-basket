import { NextResponse } from "next/server";
import { ADMIN_COOKIE, createAdminSessionToken, hasAdminSession, passwordsMatch } from "@/lib/admin-auth";

export async function GET() {
  return NextResponse.json({ authenticated: await hasAdminSession() });
}

export async function POST(request: Request) {
  try {
    const { password } = await request.json() as { password?: string };
    if (!password || !passwordsMatch(password)) return NextResponse.json({ message: "비밀번호가 올바르지 않습니다." }, { status: 401 });
    const response = NextResponse.json({ authenticated: true });
    response.cookies.set(ADMIN_COOKIE, createAdminSessionToken(), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
    return response;
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "관리자 인증에 실패했습니다." }, { status: 503 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 0 });
  return response;
}
