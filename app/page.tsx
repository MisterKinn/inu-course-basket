"use client";

import Image from "next/image";
import Link from "next/link";
import { type SupabaseClient, type User } from "@supabase/supabase-js";
import { useEffect, useMemo, useState } from "react";
import styles from "./page.module.css";
import { AdminAccessButton } from "@/components/admin-access-button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

type Course = {
  id: number; category: string; area: string; code: string; name: string; englishName: string;
  professor: string; room: string; periodSchedule: string; timeSchedule: string; periodType: string;
  price: number; unitPrice: number; credits: number; hours: number; theory: number; practice: number;
  capacity: number; classDivision: string; classType: string; grading: string; nativeLanguage: string;
};
type CourseRow = {
  id: number; completion_type: string; completion_area: string; course_code: string; course_name: string;
  course_name_en: string | null; professor: string | null; classroom: string | null;
  schedule_period: string | null; schedule_time: string | null; period_type: string | null;
  price: number; unit_price: number; credits: number; hours: number; theory_hours: number;
  practice_hours: number; capacity: number; class_division: string | null; class_type: string | null;
  grading: string | null; foreign_language: boolean;
};
type OrderItem = { courseId: number | null; name: string; professor: string; credits: number; price: number };
type Order = { id: string; createdAt: string; items: OrderItem[]; totalCredits: number; totalPrice: number };
type View = "courses" | "cart" | "orders";
type AppUser = { id: string; name: string; email: string; avatar?: string; demo?: boolean };

const PAGE_SIZE = 24;
const MENU = [
  { label: "기초교양", areas: ["학문의기초"] },
  { label: "핵심교양", areas: ["(핵심)INU세미나", "(핵심)과학기술", "(핵심)사회", "(핵심)예술체육", "(핵심)외국어", "(핵심)인문"] },
  { label: "심화교양", areas: ["과학기술", "사회", "예술체육", "외국어", "인문"] },
] as const;

function shuffleCourses(courses: Course[]) {
  const shuffled = [...courses];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function getSupabase() {
  return getSupabaseBrowserClient();
}

function toCourse(row: CourseRow): Course {
  return {
    id: Number(row.id), category: row.completion_type, area: row.completion_area, code: row.course_code,
    name: row.course_name, englishName: row.course_name_en ?? "", professor: row.professor ?? "미정",
    room: row.classroom ?? "", periodSchedule: row.schedule_period ?? "", timeSchedule: row.schedule_time ?? "",
    periodType: row.period_type ?? "", price: Number(row.price), unitPrice: Number(row.unit_price),
    credits: row.credits, hours: row.hours, theory: row.theory_hours, practice: row.practice_hours,
    capacity: row.capacity, classDivision: row.class_division ?? "", classType: row.class_type ?? "",
    grading: row.grading ?? "", nativeLanguage: row.foreign_language ? "Y" : "N",
  };
}

function formatPrice(price: number) { return new Intl.NumberFormat("ko-KR").format(price); }
function toAppUser(user: User): AppUser {
  return { id: user.id, name: user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "INU 사용자", email: user.email ?? "", avatar: user.user_metadata?.avatar_url };
}

async function fetchAccountData(client: SupabaseClient, userId: string) {
  const [cartResult, ordersResult] = await Promise.all([
    client.from("cart_items").select("course_id").eq("user_id", userId),
    client.from("orders").select("id, ordered_at, total_credits, total_price, order_items(course_id, course_name, professor, credits, price)").eq("user_id", userId).order("ordered_at", { ascending: false }),
  ]);
  if (cartResult.error) throw cartResult.error;
  if (ordersResult.error) throw ordersResult.error;
  const orders = (ordersResult.data ?? []).map((order) => ({
    id: order.id, createdAt: order.ordered_at, totalCredits: order.total_credits,
    totalPrice: Number(order.total_price), items: (order.order_items ?? []).map((item) => ({
      courseId: item.course_id === null ? null : Number(item.course_id), name: item.course_name,
      professor: item.professor, credits: item.credits, price: Number(item.price),
    })),
  }));
  return { cartIds: (cartResult.data ?? []).map((item) => Number(item.course_id)), orders };
}

function CourseCard({ course, inCart, onDetail, onCart }: { course: Course; inCart: boolean; onDetail: () => void; onCart: () => void }) {
  return <article className={styles.courseCard}>
    <div className={styles.cardTop}><span>{course.area.replace(/^\(핵심\)/, "")}</span><button onClick={onDetail}>자세히 ↗</button></div>
    <p className={styles.courseCode}>{course.code}</p><h3>{course.name}</h3><p className={styles.englishName}>{course.englishName}</p>
    <dl><div><dt>Professor</dt><dd>{course.professor}</dd></div><div><dt>Credits</dt><dd>{course.credits}학점</dd></div><div><dt>Schedule</dt><dd>{course.periodSchedule || "시간 미정"}</dd></div><div><dt>Capacity</dt><dd>{course.capacity}명</dd></div></dl>
    <div className={styles.cardPrice}><span><small>Price</small>₩{formatPrice(course.price)}</span><em>{course.grading}</em></div>
    <button className={inCart ? styles.cartedButton : styles.cartButton} onClick={onCart}>{inCart ? "✓ 담기 완료 · 취소" : "+ 장바구니 담기"}</button>
  </article>;
}

export default function Home() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [featuredCourses, setFeaturedCourses] = useState<Record<string, Course[]>>({});
  const [loadError, setLoadError] = useState("");
  const [query, setQuery] = useState("");
  const [searchBy, setSearchBy] = useState<"name" | "professor">("name");
  const [category, setCategory] = useState("전체");
  const [area, setArea] = useState("전체");
  const [page, setPage] = useState(1);
  const [cartIds, setCartIds] = useState<number[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Course | null>(null);
  const [view, setView] = useState<View>("courses");
  const [loginOpen, setLoginOpen] = useState(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [toast, setToast] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);

  useEffect(() => {
    const client = getSupabase();
    if (!client) {
      queueMicrotask(() => setLoadError("Supabase 연결 환경 변수가 없습니다."));
      return;
    }
    client.from("courses").select("*").order("id").then(({ data, error }) => {
      if (error) setLoadError(`과목 데이터를 불러오지 못했습니다: ${error.message}`);
      else {
        const nextCourses = (data as CourseRow[]).map(toCourse);
        setCourses(nextCourses);
        setFeaturedCourses(Object.fromEntries(MENU.map((group) => [
          group.label,
          shuffleCourses(nextCourses.filter((course) => course.category === group.label)).slice(0, 8),
        ])));
      }
    });
    const syncSession = (authUser: User | null) => {
      setUser(authUser ? toAppUser(authUser) : null);
      if (!authUser) { setCartIds([]); setOrders([]); return; }
      fetchAccountData(client, authUser.id)
        .then((account) => { setCartIds(account.cartIds); setOrders(account.orders); })
        .catch((error: Error) => setToast(`계정 데이터를 불러오지 못했습니다: ${error.message}`));
    };
    client.auth.getUser().then(({ data }) => syncSession(data.user));
    const { data } = client.auth.onAuthStateChange((_event, session) => syncSession(session?.user ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 2600); return () => window.clearTimeout(timer); }, [toast]);

  const filtered = useMemo(() => courses.filter((course) => {
    const keyword = query.trim().toLocaleLowerCase("ko-KR");
    const searchable = searchBy === "name" ? `${course.name} ${course.englishName}` : course.professor;
    return (!keyword || searchable.toLocaleLowerCase("ko-KR").includes(keyword)) && (category === "전체" || course.category === category) && (area === "전체" || course.area === area);
  }), [courses, query, searchBy, category, area]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleCourses = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const cartCourses = courses.filter((course) => cartIds.includes(course.id));
  const totalCredits = cartCourses.reduce((sum, course) => sum + course.credits, 0);
  const totalPrice = cartCourses.reduce((sum, course) => sum + course.price, 0);
  const isBrowsing = Boolean(query || category !== "전체" || area !== "전체");

  function selectFilter(nextCategory: string, nextArea = "전체") {
    setCategory(nextCategory); setArea(nextArea); setPage(1); setView("courses"); setMobileMenu(false);
    requestAnimationFrame(() => document.querySelector("#catalog")?.scrollIntoView({ behavior: "smooth" }));
  }
  async function refreshAccount() {
    const client = getSupabase();
    if (!client || !user) return;
    const account = await fetchAccountData(client, user.id);
    setCartIds(account.cartIds); setOrders(account.orders);
  }
  async function toggleCart(course: Course) {
    if (!user) { setLoginOpen(true); setToast("로그인 후 장바구니를 이용할 수 있습니다."); return; }
    const client = getSupabase();
    if (!client) return;
    const alreadyAdded = cartIds.includes(course.id);
    const result = alreadyAdded
      ? await client.from("cart_items").delete().eq("user_id", user.id).eq("course_id", course.id)
      : await client.from("cart_items").insert({ user_id: user.id, course_id: course.id });
    if (result.error) { setToast(`장바구니 저장 실패: ${result.error.message}`); return; }
    setCartIds((current) => alreadyAdded ? current.filter((id) => id !== course.id) : [...current, course.id]);
    setToast(alreadyAdded ? "장바구니에서 삭제했습니다." : "장바구니에 담았습니다.");
  }
  async function login() {
    const client = getSupabase();
    if (!client) { setToast("Supabase 연결 정보를 확인해 주세요."); return; }
    const { error } = await client.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin } });
    if (error) setToast(`로그인 시작 실패: ${error.message}`);
  }
  async function logout() {
    await getSupabase()?.auth.signOut(); setUser(null); setCartIds([]); setOrders([]); setView("courses"); setToast("로그아웃했습니다.");
  }
  async function clearCart() {
    const client = getSupabase();
    if (!client || !user) return;
    const { error } = await client.from("cart_items").delete().eq("user_id", user.id);
    if (error) { setToast(`장바구니 삭제 실패: ${error.message}`); return; }
    setCartIds([]); setToast("장바구니를 비웠습니다.");
  }
  async function checkout() {
    if (!cartCourses.length) return;
    const client = getSupabase();
    if (!client || !user) return;
    const { error } = await client.rpc("checkout_cart");
    if (error) { setToast(`수강 신청 실패: ${error.message}`); return; }
    await refreshAccount(); setView("orders"); setToast("수강 신청이 완료되었습니다.");
  }

  return <main className={styles.page}>
    <header className={styles.header}>
      <button className={styles.mobileMenuButton} onClick={() => setMobileMenu(true)} aria-label="분류 메뉴 열기">☰</button>
      <button className={styles.brand} onClick={() => { setView("courses"); selectFilter("전체"); }}><span>INU</span><div><strong>기초교육원</strong><small>COURSE MARKET</small></div></button>
      <nav><Link href="/orders">신청내역</Link><Link className={styles.cartLink} href="/cart">장바구니 {cartIds.length > 0 && <b>{cartIds.length}</b>}</Link>{user ? <div className={styles.profile}><span>{user.avatar ? <Image src={user.avatar} alt="" width={30} height={30} /> : user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><button onClick={logout}>로그아웃</button></div></div> : <button className={styles.loginButton} onClick={() => setLoginOpen(true)}>로그인</button>}</nav>
    </header>

    <aside className={`${styles.sidebar} ${mobileMenu ? styles.sidebarOpen : ""}`}>
      <div className={styles.sideTop}><span>교과목 분류</span><button onClick={() => setMobileMenu(false)}>×</button></div>
      <button className={category === "전체" ? styles.activeMenu : ""} onClick={() => selectFilter("전체")}>전체 교과목 <span>{courses.length}</span></button>
      {MENU.map((group) => <div className={styles.menuGroup} key={group.label}><button className={category === group.label && area === "전체" ? styles.activeMenu : ""} onClick={() => selectFilter(group.label)}><strong>{group.label}</strong><span>{courses.filter((course) => course.category === group.label).length}</span></button>{group.areas.map((item) => <button key={item} className={area === item ? styles.activeSub : ""} onClick={() => selectFilter(group.label, item)}>{item.replace(/^\(핵심\)/, "")}</button>)}</div>)}
      <div className={styles.sideNote}><b>2026 교양과목</b><p>526개 강좌를 한곳에서 비교하고 나만의 수강 후보를 담아보세요.</p></div><AdminAccessButton />
    </aside>
    {mobileMenu && <button className={styles.mobileBackdrop} onClick={() => setMobileMenu(false)} aria-label="메뉴 닫기" />}

    <div className={styles.content}>
      {view === "courses" && <>
        <section className={styles.hero}><div><span className={styles.eyebrow}>INCHEON NATIONAL UNIVERSITY · 2026</span><h1>교양을 고르는 일이<br /><em>조금 더 즐거워지도록.</em></h1><p>흩어진 교양과목 정보를 한눈에 비교하고, 원하는 수업을 장바구니에 담아보세요.</p></div><div className={styles.heroStats}><article><strong>{courses.length || "—"}</strong><span>전체 교과목</span></article><article><strong>12</strong><span>교양 영역</span></article><article><strong>{new Set(courses.map((course) => course.professor)).size || "—"}</strong><span>담당 교수</span></article></div></section>
        <section className={styles.searchPanel} id="catalog"><div className={styles.searchTabs}><button className={searchBy === "name" ? styles.searchActive : ""} onClick={() => setSearchBy("name")}>교과목명</button><button className={searchBy === "professor" ? styles.searchActive : ""} onClick={() => setSearchBy("professor")}>담당교수</button></div><div className={styles.searchRow}><label><span>⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={searchBy === "name" ? "듣고 싶은 교과목을 검색하세요" : "교수명을 입력하세요"} /></label><select value={category} onChange={(event) => { setCategory(event.target.value); setArea("전체"); setPage(1); }}><option>전체</option>{MENU.map((group) => <option key={group.label}>{group.label}</option>)}</select><select value={area} onChange={(event) => { setArea(event.target.value); setPage(1); }}><option>전체</option>{MENU.flatMap((group) => group.areas).map((item) => <option key={item}>{item}</option>)}</select></div></section>
        {loadError && <p className={styles.error}>{loadError}</p>}
        {!courses.length && !loadError && <div className={styles.loading}>과목 목록을 불러오고 있습니다…</div>}
        {isBrowsing ? <section className={styles.catalogSection}><div className={styles.sectionHeading}><div><span>SEARCH RESULT</span><h2>{area !== "전체" ? area.replace(/^\(핵심\)/, "") : category !== "전체" ? category : `“${query}” 검색 결과`}</h2></div><p>총 <b>{filtered.length}</b>개의 교과목</p></div><div className={styles.courseGrid}>{visibleCourses.map((course) => <CourseCard key={course.id} course={course} inCart={cartIds.includes(course.id)} onDetail={() => setSelected(course)} onCart={() => toggleCart(course)} />)}</div>{!filtered.length && <div className={styles.empty}>조건에 맞는 교과목이 없습니다.<button onClick={() => { setQuery(""); selectFilter("전체"); }}>전체 과목 보기</button></div>}{pageCount > 1 && <div className={styles.pagination}><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>← 이전</button><span>{page} / {pageCount}</span><button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>다음 →</button></div>}</section> : MENU.map((group) => { const items = featuredCourses[group.label] ?? []; return <section className={styles.catalogSection} key={group.label}><div className={styles.sectionHeading}><div><span>CURATED COURSES</span><h2>{group.label === "기초교양" ? "학문의 기초" : group.label}</h2></div><button onClick={() => selectFilter(group.label)}>전체보기 +</button></div><div className={styles.courseGrid}>{items.map((course) => <CourseCard key={course.id} course={course} inCart={cartIds.includes(course.id)} onDetail={() => setSelected(course)} onCart={() => toggleCart(course)} />)}</div></section>; })}
      </>}

      {view === "cart" && <section className={styles.accountPage}><div className={styles.pageHeading}><span>MY COURSE BAG</span><h1>장바구니</h1><p>신청할 교과목과 학점, 예상 금액을 확인하세요.</p></div><div className={styles.cartLayout}><div className={styles.cartList}>{cartCourses.length ? cartCourses.map((course) => <article key={course.id}><div><span>{course.category} · {course.area.replace(/^\(핵심\)/, "")}</span><button onClick={() => toggleCart(course)}>×</button></div><button className={styles.cartCourseName} onClick={() => setSelected(course)}>{course.name} ↗</button><p>{course.professor} 교수 · {course.periodSchedule || "시간 미정"}</p><footer><b>{course.credits}학점</b><strong>₩{formatPrice(course.price)}</strong></footer></article>) : <div className={styles.empty}>아직 담긴 교과목이 없습니다.<button onClick={() => setView("courses")}>교과목 둘러보기</button></div>}</div><aside className={styles.summary}><span>COURSE SUMMARY</span><h2>수강 신청 요약</h2><dl><div><dt>담긴 교과목</dt><dd>{cartCourses.length}개</dd></div><div><dt>총 신청 학점</dt><dd>{totalCredits}학점</dd></div><div><dt>총 수강가격</dt><dd>₩{formatPrice(totalPrice)}</dd></div></dl><button onClick={checkout} disabled={!cartCourses.length}>수강 신청하기</button><button className={styles.clearButton} onClick={clearCart} disabled={!cartCourses.length}>전체 삭제</button><p>신청 결과는 로그인한 계정의 데이터베이스에 저장되며 실제 결제는 발생하지 않습니다.</p></aside></div></section>}

      {view === "orders" && <section className={styles.accountPage}><div className={styles.pageHeading}><span>APPLICATION HISTORY</span><h1>수강신청 내역</h1><p>인천대학교 교양 과목 수강신청 내역을 확인하세요.</p></div><div className={styles.orderList}>{orders.length ? orders.map((order) => <article key={order.id}><header><div><span>신청번호</span><strong>{order.id.slice(0, 8).toUpperCase()}</strong></div><time>{new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" }).format(new Date(order.createdAt))}</time><b>신청완료</b></header>{order.items.map((item, index) => <button key={`${item.courseId ?? "removed"}-${index}`} onClick={() => { const course = courses.find((candidate) => candidate.id === item.courseId); if (course) setSelected(course); }}><span><strong>{item.name}</strong><small>{item.professor} 교수</small></span><em>{item.credits}학점</em><b>₩{formatPrice(item.price)}</b></button>)}<footer><span>총 {order.totalCredits}학점</span><strong>₩{formatPrice(order.totalPrice)}</strong></footer></article>) : <div className={styles.empty}>아직 수강신청 내역이 없습니다.<button onClick={() => setView("courses")}>교과목 둘러보기</button></div>}</div></section>}

      <footer className={styles.footer}><div><strong>INU COURSE MARKET</strong><p>인천대학교 기초교육원 교양 교과목 탐색 서비스</p></div><span>2026 · CREATIVE APP DEVELOPMENT</span></footer>
    </div>

    {selected && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="detail-title"><button className={styles.modalBackdrop} onClick={() => setSelected(null)} aria-label="상세창 닫기" /><div className={styles.detailModal}><button className={styles.close} onClick={() => setSelected(null)}>×</button><span className={styles.modalKicker}>{selected.category} · {selected.area}</span><h2 id="detail-title">{selected.name}</h2><p>{selected.englishName}</p><dl>{[["학수번호", selected.code], ["담당교수", selected.professor], ["강의실", selected.room || "미정"], ["시간표", selected.timeSchedule || selected.periodSchedule || "미정"], ["학점 / 시수", `${selected.credits}학점 / ${selected.hours}시수`], ["정원", `${selected.capacity}명`], ["수업유형", `${selected.classDivision} · ${selected.classType}`], ["성적평가", selected.grading], ["원어강의", selected.nativeLanguage === "Y" ? "예" : "아니오"]].map(([term, description]) => <div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}</dl><div className={styles.modalPrice}><span>수강가격</span><strong>₩{formatPrice(selected.price)}</strong></div><button className={cartIds.includes(selected.id) ? styles.cartedButton : styles.cartButton} onClick={() => toggleCart(selected)}>{cartIds.includes(selected.id) ? "✓ 담기 완료 · 취소" : "+ 장바구니 담기"}</button></div></div>}

    {loginOpen && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="login-title"><button className={styles.modalBackdrop} onClick={() => setLoginOpen(false)} aria-label="로그인창 닫기" /><div className={styles.loginModal}><button className={styles.close} onClick={() => setLoginOpen(false)}>×</button><Image src="/Mascot.jpg" width={170} height={170} alt="인천대학교 마스코트" /><span>WELCOME TO INU</span><h2 id="login-title">로그인하고 나만의<br />교양 장바구니를 만드세요.</h2><p>Google 계정으로 간편하게 시작할 수 있습니다.</p><button className={styles.googleButton} onClick={login}><b>G</b>Google로 계속하기</button></div></div>}
    {toast && <div className={styles.toast} role="status">{toast}</div>}
  </main>;
}
