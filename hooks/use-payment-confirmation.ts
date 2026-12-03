"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/contexts/app-context";
import { confirmPayment } from "@/lib/payments/client";
import { parsePaymentRequest } from "@/lib/payments/request";

type PaymentState = { status: "processing" } | { status: "completed"; syncWarning: boolean } | { status: "failed"; message: string; retryable: boolean };

export function usePaymentConfirmation(paymentKey: string | null, orderId: string | null, amount: string | null) {
  const router = useRouter();
  const { refreshAccount, notify, loading } = useApp();
  const [state, setState] = useState<PaymentState>({ status: "processing" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let valid = false;
    (async () => {
      let request;
      try { request = parsePaymentRequest({ paymentKey, orderId, amount: Number(amount) }); }
      catch { throw new Error("결제 결과 정보가 올바르지 않습니다."); }
      valid = true;
      if (loading) return;
      setState({ status: "processing" });
      await confirmPayment(request);
      if (!active) return;
      let syncWarning = false;
      try { await refreshAccount(); } catch { syncWarning = true; }
      if (!active) return;
      setState({ status: "completed", syncWarning });
      notify("수강 신청이 완료되었습니다!");
      if (!syncWarning) timer = setTimeout(() => router.replace("/orders"), 1500);
    })().catch((error) => {
      if (active) setState({ status: "failed", message: error instanceof Error ? error.message : "결제 처리에 실패했습니다.", retryable: valid });
    });
    return () => { active = false; clearTimeout(timer); };
  }, [paymentKey, orderId, amount, attempt, loading, router, refreshAccount, notify]);
  return { state, retry: () => setAttempt((value) => value + 1) };
}
