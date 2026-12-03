import { NextResponse } from "next/server";
import { hasAdminSession } from "@/lib/admin-auth";
import { InputError } from "@/lib/http";

export async function requireAdmin() {
  if (await hasAdminSession()) return null;
  return NextResponse.json({ message: "관리자 인증이 필요합니다." }, { status: 401 });
}

export function adminError(error: unknown) {
  return NextResponse.json({ message: error instanceof InputError ? error.message : "관리자 요청 처리 중 오류가 발생했습니다." }, { status: error instanceof InputError ? 400 : 500 });
}

export function withAdmin(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      const unauthorized = await requireAdmin();
      return unauthorized ?? await handler(request);
    } catch (error) { return adminError(error); }
  };
}
