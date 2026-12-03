import { queryPages } from "@/lib/query-pages";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export const GET = withAdmin(async () => {
    const client = getSupabaseAdminClient();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const month = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const [courses, users, todayOrders, monthOrders] = await Promise.all([
      client.from("courses").select("id", { count: "exact", head: true }),
      client.from("users").select("id", { count: "exact", head: true }),
      client.from("orders").select("id", { count: "exact", head: true }).gte("ordered_at", today),
      queryPages((from, to) => client.from("orders").select("total_price").gte("ordered_at", month).eq("status", "completed").order("id").range(from, to)),
    ]);
    for (const result of [courses, users, todayOrders]) if (result.error) throw result.error;
    return NextResponse.json({
      courseCount: courses.count ?? 0,
      userCount: users.count ?? 0,
      todayOrderCount: todayOrders.count ?? 0,
      monthRevenue: monthOrders.reduce((sum, order) => sum + Number(order.total_price), 0),
      accessedAt: now.toISOString(),
    });
});
