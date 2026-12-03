"use client";

import { useEffect, useState } from "react";
import { useLatestRequest } from "@/hooks/use-latest-request";
import { useDialog } from "@/hooks/use-dialog";
import { AdminNotice, AdminShell } from "@/components/admin/admin-shell";
import { formatPrice } from "@/lib/types";
import styles from "../admin.module.css";

type AdminUser = { id: string; email: string; display_name: string | null; created_at: string; order_count: number; total_paid: number; orders: { id: string; ordered_at: string; total_price: number; order_items: { course_name: string; professor: string; price: number }[] }[] };
export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]); const [search, setSearch] = useState(""); const [selected, setSelected] = useState<AdminUser | null>(null); const [error, setError] = useState("");
  const { request, cancel } = useLatestRequest();
  const dialog = useDialog(Boolean(selected), () => setSelected(null));
  useEffect(() => {
    const timer = setTimeout(() => {
      request<{ data: AdminUser[] }>(`/api/admin/users?search=${encodeURIComponent(search)}`)
        .then((result) => { if (result) { setUsers(result.data); setError(""); } })
        .catch((caught) => setError(caught.message));
    }, 200);
    return () => { clearTimeout(timer); cancel(); };
  }, [search, request, cancel]);
  return <AdminShell title="회원 관리">{error && <AdminNotice error>{error}</AdminNotice>}<div className={styles.toolbar}><input aria-label="회원 검색" placeholder="이름 또는 이메일 검색" value={search} onChange={(event) => setSearch(event.target.value)} /></div><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>이름</th><th>이메일</th><th>가입일시</th><th>신청 횟수</th><th>총 결제금액</th></tr></thead><tbody>{users.map((user) => <tr key={user.id} onClick={() => setSelected(user)}><td><button onClick={() => setSelected(user)}>{user.display_name ?? "이름 없음"}</button></td><td>{user.email}</td><td>{new Date(user.created_at).toLocaleString("ko-KR")}</td><td>{user.order_count}</td><td>₩{formatPrice(user.total_paid)}</td></tr>)}</tbody></table></div>{selected && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="member-orders-title" onClick={() => setSelected(null)}><div ref={dialog} tabIndex={-1} className={styles.modal} onClick={(event) => event.stopPropagation()}><h2 id="member-orders-title">{selected.display_name ?? selected.email} 신청내역</h2>{selected.orders.length ? selected.orders.map((order) => <div className={styles.panel} key={order.id}><strong>{order.id.slice(0, 8).toUpperCase()} · {new Date(order.ordered_at).toLocaleDateString("ko-KR")}</strong>{order.order_items.map((item) => <p key={`${order.id}-${item.course_name}`}>{item.course_name} · {item.professor} · ₩{formatPrice(item.price)}</p>)}<b>총 ₩{formatPrice(order.total_price)}</b></div>) : <p>신청내역이 없습니다.</p>}<button className={styles.primary} onClick={() => setSelected(null)}>닫기</button></div></div>}</AdminShell>;
}
