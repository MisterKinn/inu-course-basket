"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toAppUser, toCourse } from "@/lib/types";
import type { AppUser, Course, CourseRow, Order } from "@/lib/types";
import styles from "@/app/page.module.css";

type AppContextValue = {
  courses: Course[];
  cartIds: number[];
  cartCourses: Course[];
  orders: Order[];
  user: AppUser | null;
  loading: boolean;
  loadError: string;
  totalCredits: number;
  totalPrice: number;
  selected: Course | null;
  selectedAllowsCart: boolean;
  setSelected: (course: Course | null, allowsCart?: boolean) => void;
  showLogin: () => void;
  login: () => Promise<void>;
  logout: () => Promise<void>;
  toggleCart: (course: Course) => Promise<void>;
  clearCart: () => Promise<void>;
  refreshAccount: () => Promise<void>;
  deleteOrder: (orderId: string) => Promise<boolean>;
  notify: (message: string) => void;
};

const AppContext = createContext<AppContextValue | null>(null);

async function fetchAccountData(userId: string) {
  const client = getSupabaseBrowserClient();
  if (!client) throw new Error("Supabase 연결 환경 변수가 없습니다.");
  const [cartResult, ordersResult] = await Promise.all([
    client.from("cart_items").select("course_id").eq("user_id", userId),
    client
      .from("orders")
      .select("id, ordered_at, total_credits, total_price, status, order_items(course_id, course_name, professor, credits, price)")
      .eq("user_id", userId)
      .order("ordered_at", { ascending: false }),
  ]);
  if (cartResult.error) throw cartResult.error;
  if (ordersResult.error) throw ordersResult.error;
  const orders = (ordersResult.data ?? []).map((order) => ({
    id: order.id,
    createdAt: order.ordered_at,
    totalCredits: order.total_credits,
    totalPrice: Number(order.total_price),
    status: order.status as Order["status"],
    items: (order.order_items ?? []).map((item) => ({
      courseId: item.course_id === null ? null : Number(item.course_id),
      name: item.course_name,
      professor: item.professor,
      credits: item.credits,
      price: Number(item.price),
    })),
  }));
  return {
    cartIds: (cartResult.data ?? []).map((item) => Number(item.course_id)),
    orders,
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [courses, setCourses] = useState<Course[]>([]);
  const [cartIds, setCartIds] = useState<number[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [loginOpen, setLoginOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [selected, setSelectedCourse] = useState<Course | null>(null);
  const [selectedAllowsCart, setSelectedAllowsCart] = useState(true);

  const notify = useCallback((message: string) => setToast(message), []);
  const showLogin = useCallback(() => setLoginOpen(true), []);
  const refreshAccount = useCallback(async () => {
    if (!user) return;
    const account = await fetchAccountData(user.id);
    setCartIds(account.cartIds);
    setOrders(account.orders);
  }, [user]);

  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      queueMicrotask(() => {
        setLoadError("Supabase 연결 환경 변수가 없습니다.");
        setLoading(false);
      });
      return;
    }
    let cancelled = false;
    let coursesLoaded = false;
    let accountLoaded = false;
    const finishLoading = () => {
      if (!cancelled && coursesLoaded && accountLoaded) setLoading(false);
    };
    client.from("courses").select("*").order("id").then(({ data, error }) => {
      if (cancelled) return;
      if (error) setLoadError(`과목 데이터를 불러오지 못했습니다: ${error.message}`);
      else setCourses((data as CourseRow[]).map(toCourse));
      coursesLoaded = true;
      finishLoading();
    });
    const syncSession = async (authUser: Parameters<typeof toAppUser>[0] | null) => {
      setUser(authUser ? toAppUser(authUser) : null);
      if (!authUser) {
        setCartIds([]);
        setOrders([]);
        return;
      }
      try {
        const account = await fetchAccountData(authUser.id);
        setCartIds(account.cartIds);
        setOrders(account.orders);
      } catch (error) {
        setToast(`계정 데이터를 불러오지 못했습니다: ${(error as Error).message}`);
      }
    };
    client.auth.getUser().then(async ({ data }) => {
      await syncSession(data.user);
      if (cancelled) return;
      accountLoaded = true;
      finishLoading();
    });
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => void syncSession(session?.user ?? null), 0);
    });
    return () => {
      cancelled = true;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function login() {
    const client = getSupabaseBrowserClient();
    if (!client) return notify("Supabase 연결 정보를 확인해 주세요.");
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (error) notify(`로그인 시작 실패: ${error.message}`);
  }

  async function logout() {
    await getSupabaseBrowserClient()?.auth.signOut();
    setUser(null);
    setCartIds([]);
    setOrders([]);
    notify("로그아웃했습니다.");
    router.push("/");
  }

  async function toggleCart(course: Course) {
    if (!user) {
      setLoginOpen(true);
      notify("로그인 후 장바구니를 이용할 수 있습니다.");
      return;
    }
    const client = getSupabaseBrowserClient();
    if (!client) return;
    const alreadyAdded = cartIds.includes(course.id);
    const result = alreadyAdded
      ? await client.from("cart_items").delete().eq("user_id", user.id).eq("course_id", course.id)
      : await client.from("cart_items").insert({ user_id: user.id, course_id: course.id });
    if (result.error) return notify(`장바구니 저장 실패: ${result.error.message}`);
    setCartIds((current) => alreadyAdded ? current.filter((id) => id !== course.id) : [...current, course.id]);
    notify(alreadyAdded ? "장바구니에서 삭제했습니다." : "장바구니에 담았습니다.");
  }

  async function clearCart() {
    const client = getSupabaseBrowserClient();
    if (!client || !user) return;
    const { error } = await client.from("cart_items").delete().eq("user_id", user.id);
    if (error) return notify(`장바구니 삭제 실패: ${error.message}`);
    setCartIds([]);
    notify("장바구니를 비웠습니다.");
  }

  async function deleteOrder(orderId: string) {
    const client = getSupabaseBrowserClient();
    if (!client || !user) return false;
    const { error } = await client.rpc("delete_own_order", { target_order_id: orderId });
    if (error) {
      notify(`신청내역 삭제 실패: ${error.message}`);
      return false;
    }
    setOrders((current) => current.filter((order) => order.id !== orderId));
    notify("신청내역을 삭제했습니다.");
    return true;
  }

  const cartCourses = useMemo(() => courses.filter((course) => cartIds.includes(course.id)), [courses, cartIds]);
  const totalCredits = cartCourses.reduce((sum, course) => sum + course.credits, 0);
  const totalPrice = cartCourses.reduce((sum, course) => sum + course.price, 0);
  const setSelected = useCallback((course: Course | null, allowsCart = true) => {
    setSelectedCourse(course);
    setSelectedAllowsCart(allowsCart);
  }, []);

  const value: AppContextValue = {
    courses, cartIds, cartCourses, orders, user, loading, loadError, totalCredits, totalPrice,
    selected, selectedAllowsCart, setSelected, showLogin, login, logout,
    toggleCart, clearCart, refreshAccount, deleteOrder, notify,
  };

  return <AppContext.Provider value={value}>
    {children}
    {selected && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="detail-title">
      <button className={styles.modalBackdrop} onClick={() => setSelected(null)} aria-label="상세창 닫기" />
      <div className={styles.detailModal}>
        <button className={styles.close} onClick={() => setSelected(null)}>×</button>
        <span className={styles.modalKicker}>{selected.category} · {selected.area}</span>
        <h2 id="detail-title">{selected.name}</h2><p>{selected.englishName}</p>
        <dl>{[["학수번호", selected.code], ["담당교수", selected.professor], ["강의실", selected.room || "미정"], ["시간표", selected.timeSchedule || selected.periodSchedule || "미정"], ["학점 / 시수", `${selected.credits}학점 / ${selected.hours}시수`], ["정원", `${selected.capacity}명`], ["수업유형", `${selected.classDivision} · ${selected.classType}`], ["성적평가", selected.grading], ["원어강의", selected.nativeLanguage === "Y" ? "예" : "아니오"]].map(([term, description]) => <div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}</dl>
        <div className={styles.modalPrice}><span>수강가격</span><strong>₩{new Intl.NumberFormat("ko-KR").format(selected.price)}</strong></div>
        {selectedAllowsCart && <button className={cartIds.includes(selected.id) ? styles.cartedButton : styles.cartButton} onClick={() => toggleCart(selected)}>{cartIds.includes(selected.id) ? "✓ 담기 완료 · 취소" : "+ 장바구니 담기"}</button>}
      </div>
    </div>}
    {loginOpen && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="login-title">
      <button className={styles.modalBackdrop} onClick={() => setLoginOpen(false)} aria-label="로그인창 닫기" />
      <div className={styles.loginModal}><button className={styles.close} onClick={() => setLoginOpen(false)}>×</button><Image src="/Mascot.jpg" width={170} height={170} alt="인천대학교 마스코트" /><span>WELCOME TO INU</span><h2 id="login-title">로그인하고 나만의<br />교양 장바구니를 만드세요.</h2><p>Google 계정으로 간편하게 시작할 수 있습니다.</p><button className={styles.googleButton} onClick={login}><b>G</b>Google로 계속하기</button></div>
    </div>}
    {toast && <div className={styles.toast} role="status">{toast}</div>}
  </AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp은 AppProvider 안에서 사용해야 합니다.");
  return context;
}
