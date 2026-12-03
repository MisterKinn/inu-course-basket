"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AccountSidebar } from "@/components/account-sidebar";
import { SiteHeader } from "@/components/site-header";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { useApp } from "@/contexts/app-context";
import { formatPrice } from "@/lib/types";
import styles from "@/app/page.module.css";
import accountStyles from "@/app/cart/account.module.css";

const STATUS_LABEL = { pending: "결제대기", completed: "신청완료", cancelled: "취소" } as const;

export default function OrdersPage() {
  const router = useRouter();
  const { user, loading, loadError, orders, courses, setSelected, deleteOrder, showLogin } = useApp();
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  useEffect(() => {
    if (!loading && !user) {
      showLogin();
      router.replace("/");
    }
  }, [loading, user, router, showLogin]);
  if (loading || !user) return <main className={accountStyles.center}>계정 정보를 확인하고 있습니다…</main>;
  return <main className={styles.page}>
    <SiteHeader /><AccountSidebar />
    <div className={styles.content}>
      <section className={styles.accountPage}>
        <div className={styles.pageHeading}><span>APPLICATION HISTORY</span><h1>수강신청 내역</h1><p>인천대학교 교양 과목 수강신청 내역을 확인하세요.</p></div>
        {loadError && <p className={styles.error} role="alert">{loadError} 새로고침 후 다시 확인해 주세요.</p>}
        <div className={styles.orderList}>{orders.length ? orders.map((order) => <article key={order.id}><header><div><span>신청번호</span><strong>{order.id.slice(0, 8).toUpperCase()}</strong></div><time>{new Intl.DateTimeFormat("ko-KR", { dateStyle: "long", timeStyle: "short" }).format(new Date(order.createdAt))}</time><b>{STATUS_LABEL[order.status]}</b></header>{order.items.map((item, index) => <button key={`${item.courseId ?? "removed"}-${index}`} onClick={() => { const course = courses.find((candidate) => candidate.id === item.courseId); if (course) setSelected(course, false); }}><span><strong>{item.name}</strong><small>{item.professor} 교수</small></span><em>{item.credits}학점</em><b>₩{formatPrice(item.price)}</b></button>)}<footer><span>총 {order.totalCredits}학점</span><strong>₩{formatPrice(order.totalPrice)}</strong><button onClick={() => setDeletingOrderId(order.id)}>내역 삭제</button></footer></article>) : <div className={styles.empty}>아직 수강신청 내역이 없습니다.<button onClick={() => router.push("/")}>교과목 둘러보기</button></div>}</div>
      </section>
    </div>
    <ConfirmDialog open={deletingOrderId !== null} title="신청내역 삭제" description="이 신청내역을 삭제하시겠습니까? 삭제 후에는 복구할 수 없습니다." confirmLabel="삭제" danger onCancel={() => setDeletingOrderId(null)} onConfirm={async () => { if (deletingOrderId && await deleteOrder(deletingOrderId)) setDeletingOrderId(null); }} />
  </main>;
}
