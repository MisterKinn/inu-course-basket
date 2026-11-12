"use client";

import { Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import styles from "../payment.module.css";

function PaymentFailContent() {
  const params = useSearchParams();
  const router = useRouter();
  const message = params.get("message") ?? "결제가 취소되었거나 실패했습니다.";
  useEffect(() => {
    const timer = window.setTimeout(() => router.replace("/cart"), 3000);
    return () => window.clearTimeout(timer);
  }, [router]);
  return <main className={styles.paymentPage}><span className={styles.error}>결제에 실패했습니다: {message}</span><h1>잠시 후 장바구니로 돌아갑니다…</h1><button onClick={() => router.replace("/cart")}>지금 돌아가기</button></main>;
}

export default function PaymentFailPage() {
  return <Suspense fallback={<main className={styles.paymentPage}>결제 결과를 확인하고 있습니다…</main>}><PaymentFailContent /></Suspense>;
}
