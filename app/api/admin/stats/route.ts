import { NextResponse } from "next/server";
import { adminError, requireAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const client = getSupabaseAdminClient();
    const [{ data: orders, error }, { data: items, error: itemError }, { data: courses, error: courseError }] = await Promise.all([
      client.from("orders").select("id,user_id,ordered_at,total_credits,total_price,status"),
      client.from("order_items").select("order_id,course_id,course_name,professor,credits,price"),
      client.from("courses").select("id,completion_type"),
    ]);
    if (error) throw error;
    if (itemError) throw itemError;
    if (courseError) throw courseError;
    const params = new URL(request.url).searchParams;
    if (params.get("export") === "1") {
      const from = params.get("from");
      const to = params.get("to");
      const selected = (orders ?? []).filter((order) => {
        const day = order.ordered_at.slice(0, 10);
        return (!from || day >= from) && (!to || day <= to);
      });
      const orderMap = new Map(selected.map((order) => [order.id, order]));
      const rows = (items ?? []).flatMap((item) => {
        const order = orderMap.get(item.order_id);
        return order ? [{
          order_id: order.id,
          user_id: order.user_id,
          ordered_at: order.ordered_at,
          status: order.status,
          order_total_credits: order.total_credits,
          order_total_price: order.total_price,
          course_name: item.course_name,
          professor: item.professor,
          credits: item.credits,
          item_price: item.price,
        }] : [];
      });
      return NextResponse.json({ data: rows });
    }
    const completed = (orders ?? []).filter((order) => order.status === "completed");
    const now = new Date();
    const since = (days: number) => now.getTime() - days * 86400000;
    const revenueSince = (time: number) => completed.filter((order) => new Date(order.ordered_at).getTime() >= time).reduce((sum, order) => sum + Number(order.total_price), 0);
    const monthly = Array.from({ length: 6 }, (_, reverse) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - reverse), 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      return { key, value: completed.filter((order) => order.ordered_at.startsWith(key)).reduce((sum, order) => sum + Number(order.total_price), 0) };
    });
    const courseMap = new Map((courses ?? []).map((course) => [Number(course.id), course.completion_type]));
    const completedOrderIds = new Set(completed.map((order) => order.id));
    const categoryTotals = new Map<string, { count: number; revenue: number }>();
    const popular = new Map<string, { name: string; professor: string; count: number; revenue: number }>();
    for (const item of items ?? []) {
      if (!completedOrderIds.has(item.order_id)) continue;
      const category = courseMap.get(Number(item.course_id)) ?? "기타";
      const categoryTotal = categoryTotals.get(category) ?? { count: 0, revenue: 0 };
      categoryTotal.count += 1;
      categoryTotal.revenue += Number(item.price);
      categoryTotals.set(category, categoryTotal);
      const key = `${item.course_name}|${item.professor}`;
      const current = popular.get(key) ?? { name: item.course_name, professor: item.professor, count: 0, revenue: 0 };
      current.count += 1; current.revenue += Number(item.price); popular.set(key, current);
    }
    const categoryRevenue = [...categoryTotals.values()].reduce((sum, item) => sum + item.revenue, 0);
    return NextResponse.json({
      summary: { today: revenueSince(since(1)), week: revenueSince(since(7)), month: revenueSince(new Date(now.getFullYear(), now.getMonth(), 1).getTime()), all: completed.reduce((sum, order) => sum + Number(order.total_price), 0) },
      monthly,
      categories: [...categoryTotals].map(([name, item]) => ({
        name,
        count: item.count,
        revenue: item.revenue,
        revenueRatio: categoryRevenue ? item.revenue / categoryRevenue * 100 : 0,
      })),
      popular: [...popular.values()].sort((a, b) => b.count - a.count).slice(0, 10),
    });
  } catch (error) { return adminError(error); }
}
