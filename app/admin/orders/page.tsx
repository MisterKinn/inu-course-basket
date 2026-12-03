"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { AdminNotice, AdminShell } from "@/components/admin/admin-shell";
import { useLatestRequest } from "@/hooks/use-latest-request";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { toCsv } from "@/lib/csv";
import { formatPrice } from "@/lib/types";
import styles from "../admin.module.css";

type AdminOrder = { id: string; ordered_at: string; total_credits: number; total_price: number; status: string; user: { display_name: string | null; email: string } | null; order_items: { course_name: string; professor: string; credits: number; price: number }[] };
export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [filters, setFilters] = useState({ from: "", to: "", status: "all", search: "" });
  const [expanded, setExpanded] = useState("");
  const [error, setError] = useState("");
  const [pendingStatus, setPendingStatus] = useState<{ id: string; status: string } | null>(null);
  const { request, cancel } = useLatestRequest();
  const load = useCallback(async () => {
    const params = new URLSearchParams(filters);
    const result = await request<{ data: AdminOrder[] }>(`/api/admin/orders?${params}`);
    if (result) { setOrders(result.data); setError(""); }
  }, [filters, request]);
  useEffect(() => {
    const timer = window.setTimeout(() => { load().catch((caught) => setError(caught.message)); }, 0);
    return () => { window.clearTimeout(timer); cancel(); };
  }, [load, cancel]);
  async function updateStatus(id: string, status: string) {
    const response = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status }) });
    const result = await response.json(); if (!response.ok) throw new Error(result.message); setPendingStatus(null); await load();
  }
  function downloadCsv() {
    const rows = [["주문번호", "신청자", "이메일", "신청일시", "총학점", "총금액", "상태"], ...orders.map((order) => [order.id, order.user?.display_name ?? "", order.user?.email ?? "", order.ordered_at, order.total_credits, order.total_price, order.status])];
    const csv = toCsv(rows);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "inu-orders.csv"; anchor.click(); URL.revokeObjectURL(url);
  }
  return <AdminShell title="수강신청 내역 조회">{error && <AdminNotice error>{error}</AdminNotice>}<div className={styles.toolbar}><input type="date" value={filters.from} onChange={(event) => setFilters({ ...filters, from: event.target.value })} /><input type="date" value={filters.to} onChange={(event) => setFilters({ ...filters, to: event.target.value })} /><select value={filters.status} onChange={(event) => setFilters({ ...filters, status: event.target.value })}><option value="all">전체 상태</option><option value="completed">완료</option><option value="cancelled">취소</option></select><input placeholder="신청자명 또는 이메일" value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} /><button onClick={downloadCsv}>엑셀(CSV) 다운로드</button></div><div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>주문번호</th><th>신청자</th><th>신청일시</th><th>학점</th><th>금액</th><th>상태</th></tr></thead><tbody>{orders.map((order) => <Fragment key={order.id}><tr onClick={() => setExpanded(expanded === order.id ? "" : order.id)}><td><button aria-expanded={expanded === order.id} onClick={(event) => { event.stopPropagation(); setExpanded(expanded === order.id ? "" : order.id); }}>{order.id.slice(0, 8).toUpperCase()}</button></td><td>{order.user?.display_name ?? order.user?.email ?? "탈퇴 회원"}</td><td>{new Date(order.ordered_at).toLocaleString("ko-KR")}</td><td>{order.total_credits}</td><td>₩{formatPrice(order.total_price)}</td><td><select aria-label="주문 상태" value={order.status} onClick={(event) => event.stopPropagation()} onChange={(event) => setPendingStatus({ id: order.id, status: event.target.value })}><option value="completed">완료</option><option value="cancelled">취소</option></select></td></tr>{expanded === order.id && <tr><td colSpan={6}>{order.order_items.map((item) => <div key={`${item.course_name}-${item.professor}`}>{item.course_name} · {item.professor} · {item.credits}학점 · ₩{formatPrice(item.price)}</div>)}</td></tr>}</Fragment>)}</tbody></table></div><ConfirmDialog open={pendingStatus !== null} title="신청 상태 변경" description={`신청 상태를 ${pendingStatus?.status === "completed" ? "완료" : "취소"}로 변경하시겠습니까?`} confirmLabel="변경" danger={pendingStatus?.status === "cancelled"} onCancel={() => setPendingStatus(null)} onConfirm={() => pendingStatus ? updateStatus(pendingStatus.id, pendingStatus.status) : undefined} /></AdminShell>;
}
