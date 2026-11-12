import { NextResponse } from "next/server";
import { adminError, requireAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const search = new URL(request.url).searchParams.get("search")?.toLocaleLowerCase("ko-KR") ?? "";
    const client = getSupabaseAdminClient();
    const [{ data: users, error }, { data: orders, error: ordersError }] = await Promise.all([
      client.from("users").select("id,email,display_name,avatar_url,created_at").order("created_at", { ascending: false }),
      client.from("orders").select("id,user_id,ordered_at,total_price,status,order_items(course_name,professor,price)"),
    ]);
    if (error) throw error;
    if (ordersError) throw ordersError;
    const data = (users ?? []).map((user) => {
      const userOrders = (orders ?? []).filter((order) => order.user_id === user.id);
      return { ...user, order_count: userOrders.length, total_paid: userOrders.filter((order) => order.status === "completed").reduce((sum, order) => sum + Number(order.total_price), 0), orders: userOrders };
    }).filter((user) => !search || user.display_name?.toLocaleLowerCase("ko-KR").includes(search) || user.email.toLocaleLowerCase("ko-KR").includes(search));
    return NextResponse.json({ data });
  } catch (error) { return adminError(error); }
}
