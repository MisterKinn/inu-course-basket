import { NextResponse } from "next/server";
import { adminError, requireAdmin } from "@/lib/admin-api";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const { searchParams } = new URL(request.url);
    const page = Math.max(1, Number(searchParams.get("page")) || 1);
    const search = searchParams.get("search")?.trim() ?? "";
    const sort = searchParams.get("sort") === "completion_area" ? "completion_area" : "completion_type";
    const from = (page - 1) * 20;
    const client = getSupabaseAdminClient();
    const secondarySort = sort === "completion_type" ? "completion_area" : "completion_type";
    let query = client.from("courses").select("*", { count: "exact" }).order(sort).order(secondarySort).order("course_name").range(from, from + 19);
    if (search) query = query.or(`course_name.ilike.%${search.replaceAll(",", "")}%,professor.ilike.%${search.replaceAll(",", "")}%`);
    const { data, count, error } = await query;
    if (error) throw error;
    const courseIds = (data ?? []).map((course) => course.id);
    const { data: cartItems, error: cartError } = courseIds.length
      ? await client.from("cart_items").select("course_id").in("course_id", courseIds)
      : { data: [], error: null };
    if (cartError) throw cartError;
    const cartCounts = new Map<number, number>();
    for (const item of cartItems ?? []) cartCounts.set(Number(item.course_id), (cartCounts.get(Number(item.course_id)) ?? 0) + 1);
    return NextResponse.json({ data: (data ?? []).map((course) => ({ ...course, cart_count: cartCounts.get(Number(course.id)) ?? 0 })), count: count ?? 0, page });
  } catch (error) { return adminError(error); }
}

export async function POST(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const body = await request.json();
    const { data, error } = await getSupabaseAdminClient().from("courses").insert(body).select().single();
    if (error) throw error;
    return NextResponse.json(data, { status: 201 });
  } catch (error) { return adminError(error); }
}

export async function PATCH(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const body = await request.json();
    const id = Number(body.id);
    delete body.id;
    delete body.cart_count;
    const { data, error } = await getSupabaseAdminClient().from("courses").update(body).eq("id", id).select().single();
    if (error) throw error;
    return NextResponse.json(data);
  } catch (error) { return adminError(error); }
}

export async function DELETE(request: Request) {
  const unauthorized = await requireAdmin();
  if (unauthorized) return unauthorized;
  try {
    const id = Number(new URL(request.url).searchParams.get("id"));
    const client = getSupabaseAdminClient();
    const [cartRefs, orderRefs] = await Promise.all([
      client.from("cart_items").select("id", { count: "exact", head: true }).eq("course_id", id),
      client.from("order_items").select("id", { count: "exact", head: true }).eq("course_id", id),
    ]);
    if ((cartRefs.count ?? 0) + (orderRefs.count ?? 0) > 0) return NextResponse.json({ message: "장바구니 또는 신청내역에서 참조 중인 교과목입니다." }, { status: 409 });
    const { error } = await client.from("courses").delete().eq("id", id);
    if (error) throw error;
    return NextResponse.json({ deleted: true });
  } catch (error) { return adminError(error); }
}
