"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { useApp } from "@/contexts/app-context";
import styles from "../payment.module.css";

function PaymentSuccessContent() {
  const params = useSearchParams();
  const router = useRouter();
  const { refreshAccount, notify } = useApp();
  const [error, setError] = useState("");
  const confirmationStarted = useRef(false);

  useEffect(() => {
    const paymentKey = params.get("paymentKey");
    const orderId = params.get("orderId");
    const amount = Number(params.get("amount"));
    if (!paymentKey || !orderId || !Number.isInteger(amount) || amount <= 0) {
      queueMicrotask(() => setError("결제 결과 정보가 올바르지 않습니다."));
      return;
    }
    if (confirmationStarted.current) return;
    confirmationStarted.current = true;

    (async () => {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error("Supabase 연결 정보가 없습니다.");
      const { data: { session } } = await client.auth.getSession();
      if (!session) throw new Error("로그인이 만료되었습니다.");
      const response = await fetch("/api/payment/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
        body: JSON.stringify({ paymentKey, orderId, amount }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "결제 승인을 완료하지 못했습니다.");
      await refreshAccount();
      notify("수강 신청이 완료되었습니다!");
      window.setTimeout(() => router.replace("/orders"), 1500);
    })().catch((caught) => setError(caught instanceof Error ? caught.message : "결제 처리에 실패했습니다. 기초교육원으로 문의해 주세요."));
  }, [params, router, refreshAccount, notify]);
  return <main className={styles.paymentPage}>{error ? <><span className={styles.error}>결제 처리 실패</span><h1>{error}</h1><button onClick={() => router.replace("/cart")}>장바구니로 돌아가기</button></> : <><div className={styles.spinner} /><h1>결제를 처리하고 있습니다…</h1><p>창을 닫거나 새로고침하지 마세요.</p></>}</main>;
}

export default function PaymentSuccessPage() {
  return <Suspense fallback={<main className={styles.paymentPage}>결제 정보를 확인하고 있습니다…</main>}><PaymentSuccessContent /></Suspense>;
}
