"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "../admin.module.css";

export default function AdminLoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/admin/session", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.message ?? "인증에 실패했습니다.");
      router.replace("/admin");
    } catch (caught) { setError(caught instanceof Error ? caught.message : "인증에 실패했습니다."); }
    finally { setLoading(false); }
  }
  return <main className={styles.login}><form onSubmit={submit}><span>INU ADMIN</span><h1>관리자 인증</h1><p>관리자 비밀번호를 입력하세요.</p><label>비밀번호<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>{error && <div className={styles.error}>{error}</div>}<button disabled={loading}>{loading ? "확인 중…" : "확인"}</button><Link href="/" style={{ display: "block", marginTop: 18, textAlign: "center", fontSize: 13 }}>취소하고 메인으로</Link></form></main>;
}
