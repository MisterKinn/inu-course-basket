"use client";

import { useEffect, useState } from "react";
import { AdminNotice, AdminShell } from "@/components/admin/admin-shell";
import { formatPrice } from "@/lib/types";
import styles from "./admin.module.css";

type Overview = { courseCount: number; userCount: number; todayOrderCount: number; monthRevenue: number; accessedAt: string };
export default function AdminDashboard() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [previousVisit, setPreviousVisit] = useState("");
  useEffect(() => {
    queueMicrotask(() => {
      const previous = localStorage.getItem("inuAdminLastVisit") ?? "첫 접속";
      setPreviousVisit(previous === "첫 접속" ? previous : new Date(previous).toLocaleString("ko-KR"));
      localStorage.setItem("inuAdminLastVisit", new Date().toISOString());
    });
    fetch("/api/admin/overview").then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.message); return result; }).then(setData).catch((caught) => setError(caught.message));
  }, []);
  return <AdminShell title="대시보드">{error && <AdminNotice error>{error}</AdminNotice>}<div className={styles.cards}><div className={styles.card}><span>전체 교과목</span><strong>{data?.courseCount ?? "—"}</strong></div><div className={styles.card}><span>전체 회원</span><strong>{data?.userCount ?? "—"}</strong></div><div className={styles.card}><span>오늘 수강신청</span><strong>{data?.todayOrderCount ?? "—"}</strong></div><div className={styles.card}><span>이번 달 총 매출</span><strong>{data ? `₩${formatPrice(data.monthRevenue)}` : "—"}</strong></div></div><div className={styles.panel}><h2>관리 현황</h2><p>이전 접속: {previousVisit}</p><p>교과목, 신청내역, 회원 및 매출 데이터를 왼쪽 메뉴에서 관리할 수 있습니다.</p></div></AdminShell>;
}
