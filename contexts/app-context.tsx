"use client";

import Image from "next/image";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useDialog } from "@/hooks/use-dialog";
import { useCourses } from "@/hooks/use-courses";
import { useAccount } from "@/hooks/use-account";
import type { AppUser, Course, Order } from "@/lib/types";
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

export function AppProvider({ children }: { children: ReactNode }) {
  const [loginOpen, setLoginOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [selected, setSelectedCourse] = useState<Course | null>(null);
  const [selectedAllowsCart, setSelectedAllowsCart] = useState(true);
  const detailDialog = useDialog(Boolean(selected), () => setSelectedCourse(null));
  const loginDialog = useDialog(loginOpen, () => setLoginOpen(false));
  const notify = useCallback((message: string) => setToast(message), []);
  const showLogin = useCallback(() => setLoginOpen(true), []);
  const catalog = useCourses();
  const account = useAccount(notify, showLogin);
  const { courses } = catalog;
  const { user, cartIds, orders, login, logout, toggleCart, clearCart, refreshAccount, deleteOrder } = account;
  const loading = catalog.loading || account.loading;
  const loadError = catalog.error || account.error;

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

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
      <div ref={detailDialog} tabIndex={-1} className={styles.detailModal}>
        <button className={styles.close} aria-label="상세창 닫기" onClick={() => setSelected(null)}>×</button>
        <span className={styles.modalKicker}>{selected.category} · {selected.area}</span>
        <h2 id="detail-title">{selected.name}</h2><p>{selected.englishName}</p>
        <dl>{[["학수번호", selected.code], ["담당교수", selected.professor], ["강의실", selected.room || "미정"], ["시간표", selected.timeSchedule || selected.periodSchedule || "미정"], ["학점 / 시수", `${selected.credits}학점 / ${selected.hours}시수`], ["정원", `${selected.capacity}명`], ["수업유형", `${selected.classDivision} · ${selected.classType}`], ["성적평가", selected.grading], ["원어강의", selected.nativeLanguage === "Y" ? "예" : "아니오"]].map(([term, description]) => <div key={term}><dt>{term}</dt><dd>{description}</dd></div>)}</dl>
        <div className={styles.modalPrice}><span>수강가격</span><strong>₩{new Intl.NumberFormat("ko-KR").format(selected.price)}</strong></div>
        {selectedAllowsCart && <button className={cartIds.includes(selected.id) ? styles.cartedButton : styles.cartButton} onClick={() => toggleCart(selected)}>{cartIds.includes(selected.id) ? "✓ 담기 완료 · 취소" : "+ 장바구니 담기"}</button>}
      </div>
    </div>}
    {loginOpen && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="login-title">
      <button className={styles.modalBackdrop} onClick={() => setLoginOpen(false)} aria-label="로그인창 닫기" />
      <div ref={loginDialog} tabIndex={-1} className={styles.loginModal}><button className={styles.close} aria-label="로그인창 닫기" onClick={() => setLoginOpen(false)}>×</button><Image src="/Mascot.jpg" width={170} height={170} alt="인천대학교 마스코트" /><span>WELCOME TO INU</span><h2 id="login-title">로그인하고 나만의<br />교양 장바구니를 만드세요.</h2><p>Google 계정으로 간편하게 시작할 수 있습니다.</p><button className={styles.googleButton} onClick={login}><b>G</b>Google로 계속하기</button></div>
    </div>}
    {toast && <div className={styles.toast} role="status">{toast}</div>}
  </AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp은 AppProvider 안에서 사용해야 합니다.");
  return context;
}
