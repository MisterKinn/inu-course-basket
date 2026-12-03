import { InputError } from "@/lib/http";

export type PaymentRequest = { paymentKey: string; orderId: string; amount: number };
export function parsePaymentRequest(body: Record<string, unknown>): PaymentRequest {
  if (typeof body.paymentKey !== "string" || !body.paymentKey.trim() || body.paymentKey.length > 200
    || typeof body.orderId !== "string" || !/^[A-Za-z0-9_-]{6,64}$/.test(body.orderId)
    || typeof body.amount !== "number" || !Number.isSafeInteger(body.amount) || body.amount <= 0) {
    throw new InputError("결제 승인 요청이 올바르지 않습니다.");
  }
  return { paymentKey: body.paymentKey, orderId: body.orderId, amount: body.amount };
}
