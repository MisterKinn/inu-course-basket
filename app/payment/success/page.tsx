"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { usePaymentConfirmation } from "@/hooks/use-payment-confirmation";
import styles from "../payment.module.css";

function PaymentSuccessContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { state, retry } = usePaymentConfirmation(params.get("paymentKey"), params.get("orderId"), params.get("amount"));
  return <main className={styles.paymentPage} aria-live="polite">
    {state.status === "failed" ? <>
      <span className={styles.error}>결제 처리 실패</span><h1>{state.message}</h1>
      {state.retryable && <button onClick={retry}>승인 결과 다시 확인</button>}
      <button onClick={() => router.replace("/cart")}>장바구니로 돌아가기</button>
    </> : state.status === "completed" ? <>
      <h1>수강 신청이 완료되었습니다!</h1>
      {state.syncWarning && <p>결제와 주문 저장은 완료되었습니다. 신청내역을 다시 불러와 주세요.</p>}
      <button onClick={() => router.replace("/orders")}>신청내역 확인</button>
    </> : <><div className={styles.spinner} /><h1>결제를 처리하고 있습니다…</h1><p>창을 닫거나 새로고침하지 마세요.</p></>}
  </main>;
}

export default function PaymentSuccessPage() {
  return <Suspense fallback={<main className={styles.paymentPage}>결제 정보를 확인하고 있습니다…</main>}><PaymentSuccessContent /></Suspense>;
}
