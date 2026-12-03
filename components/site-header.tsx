"use client";

import Image from "next/image";
import Link from "next/link";
import { useApp } from "@/contexts/app-context";
import styles from "@/app/page.module.css";

export function SiteHeader() {
  const { cartIds, user, logout, showLogin } = useApp();
  return <header className={styles.header}>
    <Link className={styles.brand} href="/"><span>INU</span><div><strong>기초교육원</strong><small>COURSE MARKET</small></div></Link>
    <nav>
      <Link href="/orders">신청내역</Link>
      <Link className={styles.cartLink} href="/cart">장바구니 {cartIds.length > 0 && <b>{cartIds.length}</b>}</Link>
      {user ? <div className={styles.profile} tabIndex={0} aria-label="계정 메뉴"><span>{user.avatar ? <Image src={user.avatar} alt="" width={30} height={30} /> : user.name.slice(0, 1)}</span><div><strong>{user.name}</strong><button onClick={logout}>로그아웃</button></div></div> : <button className={styles.loginButton} onClick={showLogin}>로그인</button>}
    </nav>
  </header>;
}
