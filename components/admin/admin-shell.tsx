"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import styles from "@/app/admin/admin.module.css";

const MENU = [
  ["/admin", "대시보드"],
  ["/admin/courses", "교과목 관리"],
  ["/admin/orders", "수강신청 내역 조회"],
  ["/admin/users", "회원 관리"],
  ["/admin/stats", "정산 및 매출 현황"],
] as const;

export function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  useEffect(() => {
    fetch("/api/admin/session").then((response) => response.json()).then((result) => {
      if (!result.authenticated) router.replace("/admin/login");
      else setAuthorized(true);
    }).catch(() => router.replace("/admin/login"));
  }, [router]);
  async function logout() {
    await fetch("/api/admin/session", { method: "DELETE" });
    router.replace("/");
  }
  if (!authorized) return <main className={styles.loading}>관리자 권한을 확인하고 있습니다…</main>;
  return <main className={styles.admin}>
    <header><div><span>INU</span><strong>기초교육원 관리자</strong></div><nav><Link href="/">메인으로 돌아가기</Link><button onClick={logout}>로그아웃</button></nav></header>
    <aside><span>ADMIN CONSOLE</span>{MENU.map(([href, label]) => <Link key={href} href={href} className={pathname === href ? styles.active : ""}>{label}</Link>)}</aside>
    <section className={styles.content}><div className={styles.heading}><span>MANAGEMENT</span><h1>{title}</h1></div>{children}</section>
  </main>;
}

export function AdminNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={error ? styles.error : styles.notice}>{children}</div>;
}
