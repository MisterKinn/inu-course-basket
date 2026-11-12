"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "@/app/page.module.css";

export function AdminAccessButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setError("");
    const response = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
    const result = await response.json();
    if (!response.ok) return setError(result.message ?? "관리자 인증에 실패했습니다.");
    router.push("/admin");
  }
  return <>
    <button onClick={() => setOpen(true)} style={{ opacity: .55, fontSize: 12, padding: 12 }}>관리자</button>
    {open && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="admin-login-title"><button className={styles.modalBackdrop} onClick={() => setOpen(false)} aria-label="관리자 인증창 닫기" /><form className={styles.loginModal} onSubmit={submit}><button type="button" className={styles.close} onClick={() => setOpen(false)}>×</button><span>INU ADMIN</span><h2 id="admin-login-title">관리자 인증</h2><p>관리자 비밀번호를 입력하세요.</p><input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required style={{ width: "100%", height: 48, padding: "0 13px", border: "1px solid #d8deea", borderRadius: 9 }} />{error && <small style={{ color: "#b42318" }}>{error}</small>}<button className={styles.googleButton}>확인</button></form></div>}
  </>;
}
