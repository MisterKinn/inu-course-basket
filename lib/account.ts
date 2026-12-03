import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Order } from "@/lib/types";

export type OrderRow = {
  id: string; ordered_at: string; total_credits: number; total_price: number | string;
  status: Order["status"];
  order_items: { course_id: number | string | null; course_name: string; professor: string; credits: number; price: number | string }[];
};

export function toOrder(row: OrderRow): Order {
  return {
    id: row.id, createdAt: row.ordered_at, totalCredits: row.total_credits,
    totalPrice: Number(row.total_price), status: row.status,
    items: (row.order_items ?? []).map((item) => ({
      courseId: item.course_id === null ? null : Number(item.course_id),
      name: item.course_name, professor: item.professor, credits: item.credits, price: Number(item.price),
    })),
  };
}

export async function fetchAccountData(userId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase 연결 환경 변수가 없습니다.");
  const [cart, orders] = await Promise.all([
    client.from("cart_items").select("course_id").eq("user_id", userId),
    client.from("orders")
      .select("id, ordered_at, total_credits, total_price, status, order_items(course_id, course_name, professor, credits, price)")
      .eq("user_id", userId).order("ordered_at", { ascending: false }),
  ]);
  if (cart.error) throw cart.error;
  if (orders.error) throw orders.error;
  return { cartIds: (cart.data ?? []).map((item) => Number(item.course_id)), orders: (orders.data as OrderRow[] ?? []).map(toOrder) };
}
