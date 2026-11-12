import { NextResponse } from "next/server";
import { adminError, requireAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const client = getSupabaseAdminClient();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
    const month = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const [courses, users, todayOrders, monthOrders] = await Promise.all([
      client.from("courses").select("id", { count: "exact", head: true }),
      client.from("users").select("id", { count: "exact", head: true }),
      client.from("orders").select("id", { count: "exact", head: true }).gte("ordered_at", today),
      client.from("orders").select("total_price").gte("ordered_at", month).eq("status", "completed"),
    ]);
    for (const result of [courses, users, todayOrders, monthOrders]) if (result.error) throw result.error;
    return NextResponse.json({
      courseCount: courses.count ?? 0,
      userCount: users.count ?? 0,
      todayOrderCount: todayOrders.count ?? 0,
      monthRevenue: (monthOrders.data ?? []).reduce((sum, order) => sum + Number(order.total_price), 0),
      accessedAt: now.toISOString(),
    });
  } catch (error) { return adminError(error); }
}
