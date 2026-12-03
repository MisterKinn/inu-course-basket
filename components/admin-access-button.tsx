"use client";

import { useDialog } from "@/hooks/use-dialog";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "@/app/page.module.css";

export function AdminAccessButton() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const dialog = useDialog<HTMLFormElement>(open, () => { if (!loading) setOpen(false); });
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const result = await response.json();
      if (!response.ok) return setError(result.message ?? "관리자 인증에 실패했습니다.");
      router.push("/admin");
    } catch {
      setError("관리자 인증 서버에 연결하지 못했습니다.");
    } finally {
      setLoading(false);
    }
  }
  return <>
    <button onClick={() => { setError(""); setPassword(""); setOpen(true); }} style={{ opacity: .55, fontSize: 12, padding: 12 }}>관리자</button>
    {open && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="admin-login-title"><button className={styles.modalBackdrop} onClick={() => setOpen(false)} aria-label="관리자 인증창 닫기" disabled={loading} /><form ref={dialog} tabIndex={-1} className={styles.loginModal} onSubmit={submit}><button type="button" className={styles.close} aria-label="관리자 인증창 닫기" onClick={() => setOpen(false)} disabled={loading}>×</button><span>INU ADMIN</span><h2 id="admin-login-title">관리자 인증</h2><p>관리자 비밀번호를 입력하세요.</p><input aria-label="관리자 비밀번호" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required autoFocus style={{ width: "100%", height: 48, padding: "0 13px", border: "1px solid #d8deea", borderRadius: 9 }} />{error && <small style={{ color: "#b42318" }}>{error}</small>}<button className={styles.googleButton} disabled={loading}>{loading ? "확인 중…" : "확인"}</button></form></div>}
  </>;
}
