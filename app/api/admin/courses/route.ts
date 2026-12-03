import { NextResponse } from "next/server";
import { withAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { positiveInteger, readJsonObject } from "@/lib/http";
import { courseInput, searchPattern } from "@/lib/admin-validation";
import { queryPages } from "@/lib/query-pages";

export const GET = withAdmin(async (request) => {
    const { searchParams } = new URL(request.url);
    const page = positiveInteger(searchParams.get("page") || 1, "페이지");
    const search = searchParams.get("search")?.trim() ?? "";
    const sort = searchParams.get("sort") === "completion_area" ? "completion_area" : "completion_type";
    const from = (page - 1) * 20;
    const client = getSupabaseAdminClient();
    const secondarySort = sort === "completion_type" ? "completion_area" : "completion_type";
    let query = client.from("courses").select("*", { count: "exact" }).order(sort).order(secondarySort).order("course_name").range(from, from + 19);
    if (search) query = query.or(`course_name.ilike.${searchPattern(search)},professor.ilike.${searchPattern(search)}`);
    const { data, count, error } = await query;
    if (error) throw error;
    const courseIds = (data ?? []).map((course) => course.id);
    const cartItems = courseIds.length
      ? await queryPages((from, to) => client.from("cart_items").select("course_id").in("course_id", courseIds).order("id").range(from, to))
      : [];
    const cartCounts = new Map<number, number>();
    for (const item of cartItems ?? []) cartCounts.set(Number(item.course_id), (cartCounts.get(Number(item.course_id)) ?? 0) + 1);
    return NextResponse.json({ data: (data ?? []).map((course) => ({ ...course, cart_count: cartCounts.get(Number(course.id)) ?? 0 })), count: count ?? 0, page });
});

export const POST = withAdmin(async (request) => {
    const body = courseInput(await readJsonObject(request), true);
    const { data, error } = await getSupabaseAdminClient().from("courses").insert(body).select().single();
    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
});

export const PATCH = withAdmin(async (request) => {
    const input = await readJsonObject(request);
    const id = positiveInteger(input.id);
    const body = courseInput(input, false);
    const { data, error } = await getSupabaseAdminClient().from("courses").update(body).eq("id", id).select().single();
    if (error) throw error;
    return NextResponse.json(data);
});

export const DELETE = withAdmin(async (request) => {
    const id = positiveInteger(new URL(request.url).searchParams.get("id"));
    const client = getSupabaseAdminClient();
    const [cartRefs, orderRefs] = await Promise.all([
      client.from("cart_items").select("id", { count: "exact", head: true }).eq("course_id", id),
      client.from("order_items").select("id", { count: "exact", head: true }).eq("course_id", id),
    ]);
    if (cartRefs.error) throw cartRefs.error;
    if (orderRefs.error) throw orderRefs.error;
    if ((cartRefs.count ?? 0) + (orderRefs.count ?? 0) > 0) return NextResponse.json({ message: "장바구니 또는 신청내역에서 참조 중인 교과목입니다." }, { status: 409 });
    const { error } = await client.from("courses").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ deleted: true });
});
