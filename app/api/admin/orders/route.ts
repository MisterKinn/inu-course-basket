import { NextResponse } from "next/server";
import { adminError, requireAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const params = new URL(request.url).searchParams;
    const client = getSupabaseAdminClient();
    let query = client.from("orders").select("id,user_id,ordered_at,total_credits,total_price,status,order_items(course_name,professor,credits,price)").order("ordered_at", { ascending: false });
    if (params.get("from")) query = query.gte("ordered_at", params.get("from")!);
    if (params.get("to")) query = query.lte("ordered_at", `${params.get("to")}T23:59:59.999Z`);
    if (params.get("status") && params.get("status") !== "all") query = query.eq("status", params.get("status")!);
    const [{ data: orders, error }, { data: users, error: usersError }] = await Promise.all([query, client.from("users").select("id,display_name,email")]);
    if (error) throw error;
    if (usersError) throw usersError;
    const userMap = new Map((users ?? []).map((user) => [user.id, user]));
    const search = params.get("search")?.toLocaleLowerCase("ko-KR") ?? "";
    const data = (orders ?? []).map((order) => ({ ...order, user: userMap.get(order.user_id) ?? null })).filter((order) => !search || order.user?.display_name?.toLocaleLowerCase("ko-KR").includes(search) || order.user?.email?.toLocaleLowerCase("ko-KR").includes(search));
    return NextResponse.json({ data });
  } catch (error) { return adminError(error); }
}

export async function PATCH(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const { id, status } = await request.json() as { id: string; status: string };
    if (!['completed', 'cancelled'].includes(status)) return NextResponse.json({ message: "허용되지 않은 상태입니다." }, { status: 400 });
    const { error } = await getSupabaseAdminClient().from("orders").update({ status }).eq("id", id);
    if (error) throw error;
    return NextResponse.json({ updated: true });
  } catch (error) { return adminError(error); }
}
