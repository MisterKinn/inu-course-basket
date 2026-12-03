"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { fetchAccountData } from "@/lib/account";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toAppUser, type AppUser, type Course, type Order } from "@/lib/types";

const message = (error: unknown) => error instanceof Error ? error.message : String((error as { message?: string })?.message ?? "요청에 실패했습니다.");

export function useAccount(notify: (message: string) => void, showLogin: () => void) {
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [cartIds, setCartIds] = useState<number[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const active = useRef(false);
  const userId = useRef<string | null>(null);
  const generation = useRef(0);
  const pendingCart = useRef(new Set<number | "all">());
  const refreshQueued = useRef(false);

  const refreshAccount = useCallback(async () => {
    const id = userId.current;
    if (!id) return;
    if (pendingCart.current.size) { refreshQueued.current = true; return; }
    const version = ++generation.current;
    try {
      const account = await fetchAccountData(id);
      if (!active.current || userId.current !== id || generation.current !== version) return;
      setCartIds(account.cartIds); setOrders(account.orders); setError("");
    } catch (caught) {
      if (active.current && userId.current === id && generation.current === version) setError(`계정 데이터를 불러오지 못했습니다: ${message(caught)}`);
      throw caught;
    }
  }, []);

  useEffect(() => {
    active.current = true;
    const client = getSupabaseBrowserClient();
    if (!client) {
      queueMicrotask(() => { if (active.current) { setError("Supabase 연결 환경 변수가 없습니다."); setLoading(false); } });
      return () => { active.current = false; };
    }
    let authVersion = 0;
    const sync = async (authUser: User | null, version: number) => {
      if (!active.current || version !== authVersion) return;
      const id = authUser?.id ?? null;
      if (userId.current !== id) {
        generation.current += 1;
        pendingCart.current = new Set();
        refreshQueued.current = false;
        setCartIds([]); setOrders([]);
      }
      userId.current = id;
      setUser(authUser ? toAppUser(authUser) : null);
      setLoading(true);
      try { if (id) await refreshAccount(); }
      catch (caught) {
        if (active.current && version === authVersion) {
          const detail = `계정 데이터를 불러오지 못했습니다: ${message(caught)}`;
          setError(detail); notify(detail);
        }
      } finally {
        if (active.current && version === authVersion) setLoading(false);
      }
    };
    const initialVersion = authVersion;
    client.auth.getUser().then(({ data }) => sync(data.user, initialVersion)).catch((caught) => {
      if (active.current && initialVersion === authVersion) { setError(message(caught)); setLoading(false); }
    });
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const version = ++authVersion;
      // Supabase auth callbacks must not await another auth/client operation.
      window.setTimeout(() => { void sync(session?.user ?? null, version); }, 0);
    });
    return () => { active.current = false; authVersion += 1; generation.current += 1; data.subscription.unsubscribe(); };
  }, [notify, refreshAccount]);

  async function login() {
    const client = getSupabaseBrowserClient();
    if (!client) return notify("Supabase 연결 정보를 확인해 주세요.");
    try {
      const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
      if (error) throw error;
    } catch (caught) { notify(`로그인 시작 실패: ${message(caught)}`); }
  }

  async function logout() {
    try {
      const { error } = await getSupabaseBrowserClient()!.auth.signOut();
      if (error) throw error;
      userId.current = null; generation.current += 1;
      pendingCart.current = new Set(); refreshQueued.current = false;
      setUser(null); setCartIds([]); setOrders([]); setError("");
      notify("로그아웃했습니다."); router.push("/");
    } catch (caught) { notify(`로그아웃 실패: ${message(caught)}`); }
  }

  async function mutateCart(key: number | "all", action: (id: string) => PromiseLike<{ error: unknown }>, update: (ids: number[]) => number[], success: string) {
    const id = userId.current;
    if (!id) { showLogin(); notify("로그인 후 장바구니를 이용할 수 있습니다."); return; }
    if (pendingCart.current.has(key) || pendingCart.current.has("all") || (key === "all" && pendingCart.current.size)) return;
    const pending = pendingCart.current;
    if (loading) refreshQueued.current = true;
    pending.add(key); generation.current += 1;
    try {
      const { error } = await action(id);
      if (error) throw error;
      if (active.current && userId.current === id && pendingCart.current === pending) { setCartIds(update); notify(success); }
    } catch (caught) {
      if (active.current && userId.current === id) notify(`장바구니 저장 실패: ${message(caught)}`);
    } finally {
      pending.delete(key);
      if (pendingCart.current === pending && pending.size === 0 && refreshQueued.current) {
        refreshQueued.current = false;
        try { await refreshAccount(); } catch (caught) { notify(message(caught)); }
      }
    }
  }

  async function toggleCart(course: Course) {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const added = cartIds.includes(course.id);
    await mutateCart(course.id,
      (id) => added ? client.from("cart_items").delete().eq("user_id", id).eq("course_id", course.id) : client.from("cart_items").insert({ user_id: id, course_id: course.id }),
      (ids) => added ? ids.filter((id) => id !== course.id) : [...new Set([...ids, course.id])],
      added ? "장바구니에서 삭제했습니다." : "장바구니에 담았습니다.");
  }

  async function clearCart() {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    await mutateCart("all", (id) => client.from("cart_items").delete().eq("user_id", id), () => [], "장바구니를 비웠습니다.");
  }

  async function deleteOrder(orderId: string) {
    const id = userId.current;
    const client = getSupabaseBrowserClient();
    if (!client || !id) return false;
    generation.current += 1;
    try {
      const { error } = await client.rpc("delete_own_order", { target_order_id: orderId });
      if (error) throw error;
      if (active.current && userId.current === id) { generation.current += 1; setOrders((current) => current.filter((order) => order.id !== orderId)); notify("신청내역을 삭제했습니다."); }
      return true;
    } catch (caught) { notify(`신청내역 삭제 실패: ${message(caught)}`); return false; }
  }

  return { user, cartIds, orders, loading, error, login, logout, toggleCart, clearCart, refreshAccount, deleteOrder };
}
