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
    signal: AbortSignal.timeout(10000),
  });
  return { response, result: await response.json() as TossPayment & TossError };
}

export function isMatchingCompletedPayment(payment: TossPayment, paymentKey: string, orderId: string, amount: number) {
  return payment.status === "DONE"
    && payment.paymentKey === paymentKey
    && payment.orderId === orderId
    && payment.totalAmount === amount;
}

export async function confirmTossPayment(paymentKey: string, orderId: string, amount: number, authorization: string) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      signal: AbortSignal.timeout(10000),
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
