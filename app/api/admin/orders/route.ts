import { queryPages } from "@/lib/query-pages";
import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { readJsonObject } from "@/lib/http";
import { orderStatusInput } from "@/lib/admin-validation";

export const GET = withAdmin(async (request) => {
    const params = new URL(request.url).searchParams;
    const client = getSupabaseAdminClient();
    let query = client.from("orders").select("id,user_id,ordered_at,total_credits,total_price,status,order_items(course_name,professor,credits,price)").order("ordered_at", { ascending: false }).order("id");
    if (params.get("from")) query = query.gte("ordered_at", params.get("from")!);
    if (params.get("to")) query = query.lte("ordered_at", `${params.get("to")}T23:59:59.999Z`);
    if (params.get("status") && params.get("status") !== "all") query = query.eq("status", params.get("status")!);
    const [orders, users] = await Promise.all([queryPages((from, to) => query.range(from, to)), queryPages((from, to) => client.from("users").select("id,display_name,email").order("id").range(from, to))]);
    const userMap = new Map((users ?? []).map((user) => [user.id, user]));
    const search = params.get("search")?.toLocaleLowerCase("ko-KR") ?? "";
    const data = (orders ?? []).map((order) => ({ ...order, user: userMap.get(order.user_id) ?? null })).filter((order) => !search || order.user?.display_name?.toLocaleLowerCase("ko-KR").includes(search) || order.user?.email?.toLocaleLowerCase("ko-KR").includes(search));
    return NextResponse.json({ data });
});

export const PATCH = withAdmin(async (request) => {
    const { id, status } = orderStatusInput(await readJsonObject(request));
    const { error } = await getSupabaseAdminClient().from("orders").update({ status }).eq("id", id);
    if (error) throw error;
    return NextResponse.json({ updated: true });
});
