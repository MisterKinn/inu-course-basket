import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const secretKey = process.env.TOSS_SECRET_KEY;
    if (!authorization?.startsWith("Bearer ")) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
    if (!url || !anonKey || !secretKey) return NextResponse.json({ message: "결제 서버 환경 변수가 설정되지 않았습니다." }, { status: 503 });
    const body = await request.json() as { paymentKey?: string; orderId?: string; amount?: number };
    if (!body.paymentKey || !body.orderId || !Number.isInteger(body.amount) || Number(body.amount) <= 0) {
      return NextResponse.json({ message: "결제 승인 요청이 올바르지 않습니다." }, { status: 400 });
    }
    const client = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
    const { data: { user }, error: userError } = await client.auth.getUser(authorization.slice(7));
    if (userError || !user) return NextResponse.json({ message: "로그인이 만료되었습니다." }, { status: 401 });
    const { data: cart, error: cartError } = await client.from("cart_items").select("courses(price)").eq("user_id", user.id);
    if (cartError) throw cartError;
    const expectedAmount = (cart ?? []).reduce((sum, item) => {
      const course = item.courses as unknown as { price: number } | null;
      return sum + Number(course?.price ?? 0);
    }, 0);
    if (expectedAmount !== body.amount) return NextResponse.json({ message: "결제 금액이 장바구니 합계와 일치하지 않습니다." }, { status: 400 });
    const tossResponse = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: { Authorization: `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ paymentKey: body.paymentKey, orderId: body.orderId, amount: body.amount }),
    });
    const tossResult = await tossResponse.json();
    if (!tossResponse.ok) return NextResponse.json({ message: tossResult.message ?? "토스페이먼츠 결제 승인에 실패했습니다." }, { status: 400 });
    const admin = getSupabaseAdminClient();
    const { data: completedOrderId, error: checkoutError } = await admin.rpc("complete_paid_checkout_for_user", {
      target_user_id: user.id,
      payment_key: body.paymentKey,
      payment_order_id: body.orderId,
      approved_amount: body.amount,
    });
    if (checkoutError) {
      console.error("결제 승인 후 주문 저장 실패", checkoutError.message);
      return NextResponse.json(
        { message: "결제는 승인되었지만 주문 저장에 실패했습니다. 관리자에게 문의해 주세요." },
        { status: 500 },
      );
    }
    return NextResponse.json({ paymentKey: tossResult.paymentKey, orderId: completedOrderId, totalAmount: tossResult.totalAmount });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "결제 승인 중 오류가 발생했습니다." }, { status: 500 });
  }
}
