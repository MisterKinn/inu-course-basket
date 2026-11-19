"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import styles from "./page.module.css";
import { AdminAccessButton } from "@/components/admin-access-button";
import { useApp } from "@/contexts/app-context";
import { formatPrice } from "@/lib/types";
import type { Course } from "@/lib/types";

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
  const { courses, cartIds, user, loadError, toggleCart, setSelected, logout, showLogin } = useApp();
  const [query, setQuery] = useState("");
  const [searchBy, setSearchBy] = useState<"name" | "professor">("name");
  const [category, setCategory] = useState("전체");
  const [area, setArea] = useState("전체");
  const [page, setPage] = useState(1);
  const [mobileMenu, setMobileMenu] = useState(false);

  const featuredCourses = useMemo(() => Object.fromEntries(MENU.map((group) => [
    group.label,
    shuffleCourses(courses.filter((course) => course.category === group.label)).slice(0, 8),
  ])), [courses]);

  const filtered = useMemo(() => courses.filter((course) => {
    const keyword = query.trim().toLocaleLowerCase("ko-KR");
    const searchable = searchBy === "name" ? `${course.name} ${course.englishName}` : course.professor;
    return (!keyword || searchable.toLocaleLowerCase("ko-KR").includes(keyword)) && (category === "전체" || course.category === category) && (area === "전체" || course.area === area);
  }), [courses, query, searchBy, category, area]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleCourses = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const isBrowsing = Boolean(query || category !== "전체" || area !== "전체");

  function selectFilter(nextCategory: string, nextArea = "전체") {
    setCategory(nextCategory); setArea(nextArea); setPage(1); setMobileMenu(false);
    requestAnimationFrame(() => document.querySelector("#catalog")?.scrollIntoView({ behavior: "smooth" }));
  }

  return <main className={styles.page}>
    <header className={styles.header}>
      <button className={styles.mobileMenuButton} onClick={() => setMobileMenu(true)} aria-label="분류 메뉴 열기">☰</button>
      <button className={styles.brand} onClick={() => selectFilter("전체")}><span>INU</span><div><strong>기초교육원</strong><small>COURSE MARKET</small></div></button>
      <nav><Link href="/orders">신청내역</Link><Link className={styles.cartLink} href="/cart">장바구니 {cartIds.length > 0 && <b>{cartIds.length}</b>}</Link>{user ? <div className={styles.profile}><span>{user.avatar ? <Image src={user.avatar} alt="" width={30} height={30} /> : user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><button onClick={logout}>로그아웃</button></div></div> : <button className={styles.loginButton} onClick={showLogin}>로그인</button>}</nav>
    </header>

    <aside className={`${styles.sidebar} ${mobileMenu ? styles.sidebarOpen : ""}`}>
      <div className={styles.sideTop}><span>교과목 분류</span><button onClick={() => setMobileMenu(false)}>×</button></div>
      <button className={category === "전체" ? styles.activeMenu : ""} onClick={() => selectFilter("전체")}>전체 교과목 <span>{courses.length}</span></button>
      {MENU.map((group) => <div className={styles.menuGroup} key={group.label}><button className={category === group.label && area === "전체" ? styles.activeMenu : ""} onClick={() => selectFilter(group.label)}><strong>{group.label}</strong><span>{courses.filter((course) => course.category === group.label).length}</span></button>{group.areas.map((item) => <button key={item} className={area === item ? styles.activeSub : ""} onClick={() => selectFilter(group.label, item)}>{item.replace(/^\(핵심\)/, "")}</button>)}</div>)}
      <div className={styles.sideNote}><b>2026 교양과목</b><p>526개 강좌를 한곳에서 비교하고 나만의 수강 후보를 담아보세요.</p></div><AdminAccessButton />
    </aside>
    {mobileMenu && <button className={styles.mobileBackdrop} onClick={() => setMobileMenu(false)} aria-label="메뉴 닫기" />}

    <div className={styles.content}>
      <>
        <section className={styles.hero}><div><span className={styles.eyebrow}>INCHEON NATIONAL UNIVERSITY · 2026</span><h1>교양을 고르는 일이<br /><em>조금 더 즐거워지도록.</em></h1><p>흩어진 교양과목 정보를 한눈에 비교하고, 원하는 수업을 장바구니에 담아보세요.</p></div><div className={styles.heroStats}><article><strong>{courses.length || "—"}</strong><span>전체 교과목</span></article><article><strong>12</strong><span>교양 영역</span></article><article><strong>{new Set(courses.map((course) => course.professor)).size || "—"}</strong><span>담당 교수</span></article></div></section>
        <section className={styles.searchPanel} id="catalog"><div className={styles.searchTabs}><button className={searchBy === "name" ? styles.searchActive : ""} onClick={() => setSearchBy("name")}>교과목명</button><button className={searchBy === "professor" ? styles.searchActive : ""} onClick={() => setSearchBy("professor")}>담당교수</button></div><div className={styles.searchRow}><label><span>⌕</span><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder={searchBy === "name" ? "듣고 싶은 교과목을 검색하세요" : "교수명을 입력하세요"} /></label><select value={category} onChange={(event) => { setCategory(event.target.value); setArea("전체"); setPage(1); }}><option>전체</option>{MENU.map((group) => <option key={group.label}>{group.label}</option>)}</select><select value={area} onChange={(event) => { setArea(event.target.value); setPage(1); }}><option>전체</option>{MENU.flatMap((group) => group.areas).map((item) => <option key={item}>{item}</option>)}</select></div></section>
        {loadError && <p className={styles.error}>{loadError}</p>}
        {!courses.length && !loadError && <div className={styles.loading}>과목 목록을 불러오고 있습니다…</div>}
        {isBrowsing ? <section className={styles.catalogSection}><div className={styles.sectionHeading}><div><span>SEARCH RESULT</span><h2>{area !== "전체" ? area.replace(/^\(핵심\)/, "") : category !== "전체" ? category : `“${query}” 검색 결과`}</h2></div><p>총 <b>{filtered.length}</b>개의 교과목</p></div><div className={styles.courseGrid}>{visibleCourses.map((course) => <CourseCard key={course.id} course={course} inCart={cartIds.includes(course.id)} onDetail={() => setSelected(course)} onCart={() => toggleCart(course)} />)}</div>{!filtered.length && <div className={styles.empty}>조건에 맞는 교과목이 없습니다.<button onClick={() => { setQuery(""); selectFilter("전체"); }}>전체 과목 보기</button></div>}{pageCount > 1 && <div className={styles.pagination}><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>← 이전</button><span>{page} / {pageCount}</span><button disabled={page === pageCount} onClick={() => setPage((current) => current + 1)}>다음 →</button></div>}</section> : MENU.map((group) => { const items = featuredCourses[group.label] ?? []; return <section className={styles.catalogSection} key={group.label}><div className={styles.sectionHeading}><div><span>CURATED COURSES</span><h2>{group.label === "기초교양" ? "학문의 기초" : group.label}</h2></div><button onClick={() => selectFilter(group.label)}>전체보기 +</button></div><div className={styles.courseGrid}>{items.map((course) => <CourseCard key={course.id} course={course} inCart={cartIds.includes(course.id)} onDetail={() => setSelected(course)} onCart={() => toggleCart(course)} />)}</div></section>; })}
      </>

      <footer className={styles.footer}><div><strong>INU COURSE MARKET</strong><p>인천대학교 기초교육원 교양 교과목 탐색 서비스</p></div><span>2026 · CREATIVE APP DEVELOPMENT</span></footer>
    </div>

  </main>;
}
