import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

type TossPayment = {
  paymentKey?: string;
  orderId?: string;
  totalAmount?: number;
  status?: string;
};

type TossError = {
  code?: string;
  message?: string;
};

const PROCESSING_ERROR_CODES = new Set(["ALREADY_PROCESSING_REQUEST", "IDEMPOTENT_REQUEST_PROCESSING"]);
const PROCESSED_ERROR_CODES = new Set(["ALREADY_PROCESSED_PAYMENT", "ALREADY_COMPLETED_PAYMENT"]);

function wait(milliseconds: number) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function getTossPayment(paymentKey: string, authorization: string) {
  const response = await fetch(`https://api.tosspayments.com/v1/payments/${encodeURIComponent(paymentKey)}`, {
    headers: { Authorization: authorization },
    cache: "no-store",
  });
  return { response, result: await response.json() as TossPayment & TossError };
}

function isMatchingCompletedPayment(payment: TossPayment, paymentKey: string, orderId: string, amount: number) {
  return payment.status === "DONE"
    && payment.paymentKey === paymentKey
    && payment.orderId === orderId
    && payment.totalAmount === amount;
}

async function confirmTossPayment(paymentKey: string, orderId: string, amount: number, authorization: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: {
        Authorization: authorization,
        "Content-Type": "application/json",
        "Idempotency-Key": orderId,
      },
      body: JSON.stringify({ paymentKey, orderId, amount }),
    });
    const result = await response.json() as TossPayment & TossError;
    if (response.ok) return result;

    if (PROCESSED_ERROR_CODES.has(result.code ?? "") || PROCESSING_ERROR_CODES.has(result.code ?? "")) {
      const payment = await getTossPayment(paymentKey, authorization);
      if (payment.response.ok && isMatchingCompletedPayment(payment.result, paymentKey, orderId, amount)) return payment.result;
    }

    if (PROCESSING_ERROR_CODES.has(result.code ?? "") && attempt < 3) {
      await wait(400 * (attempt + 1));
      continue;
    }

    throw new Error(result.message ?? "토스페이먼츠 결제 승인에 실패했습니다.");
  }
  throw new Error("결제 승인이 아직 처리 중입니다. 잠시 후 다시 확인해 주세요.");
}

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
    return NextResponse.json({ message: error instanceof Error ? error.message : "결제 승인 중 오류가 발생했습니다." }, { status: 500 });
  }
}
