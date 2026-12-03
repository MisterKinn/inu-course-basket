"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDialog } from "@/hooks/use-dialog";
import { AccountSidebar } from "@/components/account-sidebar";
import { SiteHeader } from "@/components/site-header";
import { useApp } from "@/contexts/app-context";
import { formatPrice } from "@/lib/types";
import styles from "@/app/page.module.css";
import accountStyles from "./account.module.css";

export default function CartPage() {
  const router = useRouter();
  const { user, loading, loadError, cartCourses, totalCredits, totalPrice, toggleCart, clearCart, setSelected, showLogin, notify } = useApp();
  const [payerOpen, setPayerOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [paying, setPaying] = useState(false);
  const paymentPending = useRef(false);
  const payerDialog = useDialog(payerOpen, () => { if (!paymentPending.current) setPayerOpen(false); });

  useEffect(() => {
    if (!loading && !user) {
      showLogin();
      router.replace("/");
    }
  }, [loading, user, router, showLogin]);

  function openPayer() {
    if (!user) return showLogin();
    setName(user.name);
    setEmail(user.email);
    setErrors({});
    setPayerOpen(true);
  }

  async function requestPayment() {
    if (paymentPending.current) return;
    const nextErrors: typeof errors = {};
    if (!name.trim()) nextErrors.name = "이름을 입력해 주세요.";
    if (!/^\S+@\S+\.\S+$/.test(email)) nextErrors.email = "올바른 이메일을 입력해 주세요.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length || !user) return;
    const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
    if (!clientKey) return notify("토스페이먼츠 클라이언트 키가 설정되지 않았습니다.");
    paymentPending.current = true;
    setPaying(true);
    try {
      const { loadTossPayments } = await import("@tosspayments/tosspayments-sdk");
      const tossPayments = await loadTossPayments(clientKey);
      const payment = tossPayments.payment({ customerKey: user.id });
      await payment.requestPayment({
        method: "CARD",
        amount: { currency: "KRW", value: totalPrice },
        orderId: `INU-${crypto.randomUUID()}`,
        orderName: "인천대학교 기초교육원 교양 교과목 결제",
        successUrl: `${window.location.origin}/payment/success`,
        failUrl: `${window.location.origin}/payment/fail`,
        customerName: name.trim(),
        customerEmail: email.trim(),
        card: { useEscrow: false, flowMode: "DEFAULT", useCardPoint: false, useAppCardOnly: false },
      });
    } catch (error) {
      notify(error instanceof Error ? error.message : "결제창을 열지 못했습니다.");
    } finally {
      paymentPending.current = false;
      setPaying(false);
    }
  }

  if (loading || !user) return <main className={accountStyles.center}>계정 정보를 확인하고 있습니다…</main>;

  return <main className={styles.page}>
    <SiteHeader /><AccountSidebar />
    <div className={styles.content}>
      <section className={styles.accountPage}>
        <div className={styles.pageHeading}><span>MY COURSE BAG</span><h1>장바구니</h1><p>신청할 교과목과 학점, 예상 금액을 확인하세요.</p></div>
        {loadError && <p className={styles.error} role="alert">{loadError} 새로고침 후 다시 확인해 주세요.</p>}
        <div className={styles.cartLayout}>
          <div className={styles.cartList}>{cartCourses.length ? cartCourses.map((course) => <article key={course.id}><div><span>{course.category} · {course.area.replace(/^\(핵심\)/, "")}</span><button aria-label={`${course.name} 삭제`} onClick={() => toggleCart(course)}>×</button></div><button className={styles.cartCourseName} onClick={() => setSelected(course)}>{course.name} ↗</button><p>{course.professor} 교수 · {course.periodSchedule || "시간 미정"}</p><footer><b>{course.credits}학점</b><strong>₩{formatPrice(course.price)}</strong></footer></article>) : <div className={styles.empty}>아직 담긴 교과목이 없습니다.<button onClick={() => router.push("/")}>교과목 둘러보기</button></div>}</div>
          <aside className={styles.summary}><span>COURSE SUMMARY</span><h2>수강 신청 요약</h2><dl><div><dt>담긴 교과목</dt><dd>{cartCourses.length}개</dd></div><div><dt>총 신청 학점</dt><dd>{totalCredits}학점</dd></div><div><dt>총 수강가격</dt><dd>₩{formatPrice(totalPrice)}</dd></div></dl><button onClick={openPayer} disabled={!cartCourses.length || Boolean(loadError)}>수강 신청 및 결제</button><button className={styles.clearButton} onClick={clearCart} disabled={!cartCourses.length || Boolean(loadError)}>전체 삭제</button><p>결제 승인 후 신청내역이 데이터베이스에 안전하게 저장됩니다.</p></aside>
        </div>
      </section>
      <footer className={styles.footer}><div><strong>INU COURSE MARKET</strong><p>인천대학교 기초교육원 교양 교과목 탐색 서비스</p></div></footer>
    </div>
    {payerOpen && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="payer-title"><button className={styles.modalBackdrop} disabled={paying} onClick={() => setPayerOpen(false)} aria-label="결제자 정보창 닫기" /><div ref={payerDialog} tabIndex={-1} className={accountStyles.payerModal}><button className={styles.close} aria-label="결제자 정보창 닫기" disabled={paying} onClick={() => setPayerOpen(false)}>×</button><span>PAYMENT INFORMATION</span><h2 id="payer-title">결제자 정보 입력</h2><label>이름<input value={name} onChange={(event) => setName(event.target.value)} />{errors.name && <small>{errors.name}</small>}</label><label>이메일<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />{errors.email && <small>{errors.email}</small>}</label><div><button className={accountStyles.cancelButton} disabled={paying} onClick={() => setPayerOpen(false)}>취소</button><button onClick={requestPayment} disabled={paying}>{paying ? "결제창 여는 중…" : "결제하기"}</button></div></div></div>}
  </main>;
}
