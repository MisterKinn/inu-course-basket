import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

import { confirmTossPayment, isMatchingCompletedPayment } from "@/lib/payments/toss";
import { InputError, readJsonObject } from "@/lib/http";
import { parsePaymentRequest } from "@/lib/payments/request";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization");
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const secretKey = process.env.TOSS_SECRET_KEY;
    if (!authorization?.startsWith("Bearer ")) return NextResponse.json({ message: "로그인이 필요합니다." }, { status: 401 });
    if (!url || !anonKey || !secretKey) return NextResponse.json({ message: "결제 서버 환경 변수가 설정되지 않았습니다." }, { status: 503 });
    const body = parsePaymentRequest(await readJsonObject(request));
    const client = createClient(url, anonKey, { global: { headers: { Authorization: authorization } }, auth: { persistSession: false } });
    const { data: { user }, error: userError } = await client.auth.getUser(authorization.slice(7));
    if (userError || !user) return NextResponse.json({ message: "로그인이 만료되었습니다." }, { status: 401 });
    const admin = getSupabaseAdminClient();
    const { data: existingOrder, error: existingOrderError } = await admin
      .from("orders")
      .select("id, user_id, total_price, toss_payment_key")
      .eq("toss_order_id", body.orderId)
      .maybeSingle();
    if (existingOrderError) throw existingOrderError;
    if (existingOrder) {
      const matchesRequest = existingOrder.user_id === user.id
        && existingOrder.toss_payment_key === body.paymentKey
        && Number(existingOrder.total_price) === body.amount;
      if (!matchesRequest) return NextResponse.json({ message: "이미 다른 결제에 사용된 주문번호입니다." }, { status: 409 });
      return NextResponse.json({ paymentKey: body.paymentKey, orderId: existingOrder.id, totalAmount: Number(existingOrder.total_price) });
    }
    const { data: cart, error: cartError } = await client.from("cart_items").select("courses(price)").eq("user_id", user.id);
    if (cartError) throw cartError;
    const expectedAmount = (cart ?? []).reduce((sum, item) => {
      const course = item.courses as unknown as { price: number } | null;
      return sum + Number(course?.price ?? 0);
    }, 0);
    if (expectedAmount !== body.amount) return NextResponse.json({ message: "결제 금액이 장바구니 합계와 일치하지 않습니다." }, { status: 400 });
    const tossAuthorization = `Basic ${Buffer.from(`${secretKey}:`).toString("base64")}`;
    const tossResult = await confirmTossPayment(body.paymentKey, body.orderId, body.amount, tossAuthorization);
    if (!isMatchingCompletedPayment(tossResult, body.paymentKey, body.orderId, body.amount)) {
      return NextResponse.json({ message: "승인된 결제 정보가 요청 내용과 일치하지 않습니다." }, { status: 409 });
    }
    const { data: completedOrderId, error: checkoutError } = await admin.rpc("complete_paid_checkout_for_user", {
      target_user_id: user.id,
      payment_key: body.paymentKey,
      payment_order_id: body.orderId,
      approved_amount: body.amount,
    });
    if (checkoutError) {
      const { data: completedOrder } = await admin
        .from("orders")
        .select("id, user_id, total_price, toss_payment_key")
        .eq("toss_order_id", body.orderId)
        .maybeSingle();
      if (completedOrder
        && completedOrder.user_id === user.id
        && completedOrder.toss_payment_key === body.paymentKey
        && Number(completedOrder.total_price) === body.amount) {
        return NextResponse.json({ paymentKey: body.paymentKey, orderId: completedOrder.id, totalAmount: Number(completedOrder.total_price) });
      }
      console.error("결제 승인 후 주문 저장 실패", checkoutError.message);
      return NextResponse.json(
        { message: "결제는 승인되었지만 주문 저장에 실패했습니다. 관리자에게 문의해 주세요." },
        { status: 500 },
      );
    }
    return NextResponse.json({ paymentKey: tossResult.paymentKey, orderId: completedOrderId, totalAmount: tossResult.totalAmount });
  } catch (error) {
    return NextResponse.json({ message: error instanceof InputError ? error.message : "결제 승인 중 오류가 발생했습니다. 잠시 후 다시 확인해 주세요." }, { status: error instanceof InputError ? 400 : 500 });
  }
}
