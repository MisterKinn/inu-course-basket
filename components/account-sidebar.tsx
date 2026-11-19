import Link from "next/link";
import { AdminAccessButton } from "@/components/admin-access-button";
import styles from "@/app/page.module.css";

export function AccountSidebar() {
  return <aside className={styles.sidebar}>
    <div className={styles.sideTop}><span>MY INU</span></div>
    <Link href="/">전체 교과목</Link>
    <Link href="/cart"><strong>장바구니</strong></Link>
    <Link href="/orders"><strong>수강신청 내역</strong></Link>
    <div className={styles.sideNote}><b>2026 교양과목</b><p>526개 강좌를 비교하고 안전하게 신청하세요.</p></div>
    <AdminAccessButton />
  </aside>;
}
