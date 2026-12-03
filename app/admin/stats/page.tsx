"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AdminNotice, AdminShell } from "@/components/admin/admin-shell";
import { toCsv } from "@/lib/csv";
import { useDialog } from "@/hooks/use-dialog";
import { formatPrice } from "@/lib/types";
import styles from "../admin.module.css";

type Stats = {
  summary: { today: number; week: number; month: number; all: number };
  monthly: { key: string; value: number }[];
  categories: { name: string; count: number; revenue: number; revenueRatio: number }[];
  popular: { name: string; professor: string; count: number; revenue: number }[];
};

const CHART_COLORS = ["#526dd9", "#8a6bd1", "#2f9b8f", "#e19b4b"];

export default function AdminStatsPage() {
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState("");
  const [downloadOpen, setDownloadOpen] = useState(false);
  const dialog = useDialog(downloadOpen, () => setDownloadOpen(false));
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  useEffect(() => {
    fetch("/api/admin/stats")
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message);
        return result;
      })
      .then(setData)
      .catch((caught) => setError(caught.message));
  }, []);

  async function downloadCsv() {
    if (from && to && from > to) {
      setError("시작일은 종료일보다 늦을 수 없습니다.");
      return;
    }
    const params = new URLSearchParams({ export: "1" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const response = await fetch(`/api/admin/stats?${params}`);
    const result = await response.json();
    if (!response.ok) {
      setError(result.message ?? "정산 데이터를 불러오지 못했습니다.");
      return;
    }
    const headers = ["주문번호", "회원ID", "신청일시", "상태", "주문학점", "주문금액", "교과목명", "담당교수", "교과목학점", "교과목금액"];
    const rows = result.data.map((row: Record<string, unknown>) => [row.order_id, row.user_id, row.ordered_at, row.status, row.order_total_credits, row.order_total_price, row.course_name, row.professor, row.credits, row.item_price]);
    const csv = toCsv([headers, ...rows]);
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `inu-settlement-${from || "all"}-${to || "all"}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    setDownloadOpen(false);
  }

  return <AdminShell title="정산 및 매출 현황">
    {error && <AdminNotice error>{error}</AdminNotice>}
    <div className={styles.toolbar}><button onClick={() => setDownloadOpen(true)}>정산 데이터 다운로드</button></div>
    <div className={styles.cards}>
      {[["오늘", data?.summary.today], ["이번 주", data?.summary.week], ["이번 달", data?.summary.month], ["전체", data?.summary.all]].map(([label, value]) => <div className={styles.card} key={String(label)}><span>{label} 매출</span><strong>{typeof value === "number" ? `₩${formatPrice(value)}` : "—"}</strong></div>)}
    </div>
    <div className={styles.panel}>
      <h2>최근 6개월 매출</h2>
      <div className={styles.chartCanvas}><ResponsiveContainer width="100%" height="100%"><BarChart data={data?.monthly ?? []}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="key" /><YAxis /><Tooltip /><Bar dataKey="value" name="매출" fill="#526dd9" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer></div>
    </div>
    <div className={styles.panel}>
      <h2>이수구분별 신청 건수 및 매출 비율</h2>
      <div className={styles.categoryChart}>
        <div className={styles.chartCanvas}><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data?.categories ?? []} dataKey="revenue" nameKey="name" innerRadius={58} outerRadius={92} paddingAngle={2}>{data?.categories.map((item, index) => <Cell key={item.name} fill={CHART_COLORS[index % CHART_COLORS.length]} />)}</Pie><Tooltip /><Legend /></PieChart></ResponsiveContainer></div>
        <div className={styles.categorySummary}>{data?.categories.map((item, index) => <div key={item.name}><i style={{ background: CHART_COLORS[index % CHART_COLORS.length] }} /><span>{item.name}</span><b>{item.count}건</b><strong>{item.revenueRatio.toFixed(1)}% · ₩{formatPrice(item.revenue)}</strong></div>)}</div>
      </div>
    </div>
    <div className={styles.panel}>
      <h2>인기 교과목 TOP 10</h2>
      <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>순위</th><th>교과목명</th><th>담당교수</th><th>신청 횟수</th><th>총 수강가격</th></tr></thead><tbody>{data?.popular.map((item, index) => <tr key={`${item.name}-${item.professor}`}><td>{index + 1}</td><td>{item.name}</td><td>{item.professor}</td><td>{item.count}</td><td>₩{formatPrice(item.revenue)}</td></tr>)}</tbody></table></div>
    </div>
    {downloadOpen && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="settlement-title" onClick={() => setDownloadOpen(false)}><div ref={dialog} tabIndex={-1} className={styles.modal} onClick={(event) => event.stopPropagation()}><h2 id="settlement-title">정산 기간 선택</h2><div className={styles.form}><label>시작일<input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>종료일<input type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label><div className={styles.formActions}><button className={styles.secondary} onClick={() => setDownloadOpen(false)}>취소</button><button className={styles.primary} onClick={() => { void downloadCsv().catch(() => setError("정산 데이터를 내려받지 못했습니다. 다시 시도해 주세요.")); }}>CSV 다운로드</button></div></div></div></div>}
  </AdminShell>;
}
