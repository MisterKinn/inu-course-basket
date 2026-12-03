import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PaymentRequest } from "./request";

// Share only in-flight work. Never persist payment keys or cache another user's result.
const pending = new Map<string, Promise<void>>();
export async function confirmPayment(request: PaymentRequest) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase 연결 정보가 없습니다.");
  const { data: { session } } = await client.auth.getSession();
  if (!session) throw new Error("로그인이 만료되었습니다.");
  const key = JSON.stringify([session.user.id, request.orderId, request.paymentKey, request.amount]);
  const existing = pending.get(key);
  if (existing) return existing;
  const task = (async () => {
    const response = await fetch("/api/payment/confirm", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify(request),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message ?? "결제 승인을 완료하지 못했습니다.");
  })();
  pending.set(key, task);
  try { await task; } finally { if (pending.get(key) === task) pending.delete(key); }
}
