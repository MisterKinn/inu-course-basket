import { queryPages } from "@/lib/query-pages";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const GET = withAdmin(async (request) => {
    const search = new URL(request.url).searchParams.get("search")?.toLocaleLowerCase("ko-KR") ?? "";
    const client = getSupabaseAdminClient();
    const [users, orders] = await Promise.all([
      queryPages((from, to) => client.from("users").select("id,email,display_name,avatar_url,created_at").order("created_at", { ascending: false }).order("id").range(from, to)),
      queryPages((from, to) => client.from("orders").select("id,user_id,ordered_at,total_price,status,order_items(course_name,professor,price)").order("id").range(from, to)),
    ]);
    const byUser = new Map<string, typeof orders>();
    for (const order of orders) {
      const list = byUser.get(order.user_id) ?? [];
      list.push(order); byUser.set(order.user_id, list);
    }
    const data = (users ?? []).map((user) => {
      const userOrders = byUser.get(user.id) ?? [];
      return { ...user, order_count: userOrders.length, total_paid: userOrders.filter((order) => order.status === "completed").reduce((sum, order) => sum + Number(order.total_price), 0), orders: userOrders };
    }).filter((user) => !search || user.display_name?.toLocaleLowerCase("ko-KR").includes(search) || user.email.toLocaleLowerCase("ko-KR").includes(search));
    return NextResponse.json({ data });
});
