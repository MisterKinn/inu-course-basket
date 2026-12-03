"use client";

import { useCallback, useEffect, useState } from "react";
import { AdminNotice, AdminShell } from "@/components/admin/admin-shell";
import { useDialog } from "@/hooks/use-dialog";
import { useLatestRequest } from "@/hooks/use-latest-request";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatPrice } from "@/lib/types";
import styles from "../admin.module.css";

type CourseRow = Record<string, string | number | boolean | null> & { id: number; course_name: string; professor: string; completion_type: string; completion_area: string; credits: number; price: number; capacity: number; cart_count?: number };
const TEXT_FIELDS = [
  ["completion_type", "이수구분"], ["completion_area", "이수영역"], ["course_code", "학수번호"], ["course_name", "교과목명"], ["course_name_en", "영문 교과목명"], ["professor", "담당교수"], ["classroom", "강의실"], ["schedule_period", "교시 시간표"], ["schedule_time", "실제 시간표"], ["period_type", "시간표 유형"], ["class_division", "수업구분"], ["class_type", "수업유형"], ["grading", "성적평가"],
] as const;
const NUMBER_FIELDS = [["id", "ID"], ["price", "수강가격"], ["unit_price", "학점당 단가"], ["credits", "학점"], ["hours", "시수"], ["theory_hours", "이론시수"], ["practice_hours", "실습시수"], ["capacity", "정원"]] as const;
const EMPTY: CourseRow = { id: 0, completion_type: "", completion_area: "", course_code: "", course_name: "", course_name_en: "", professor: "", classroom: "", schedule_period: "", schedule_time: "", period_type: "", price: 0, unit_price: 0, credits: 0, hours: 0, theory_hours: 0, practice_hours: 0, capacity: 0, class_division: "", class_type: "", grading: "", foreign_language: false };

export default function AdminCoursesPage() {
  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"completion_type" | "completion_area">("completion_type");
  const [draftSearch, setDraftSearch] = useState("");
  const [editing, setEditing] = useState<CourseRow | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingAction, setPendingAction] = useState<{ type: "save" } | { type: "delete"; course: CourseRow } | null>(null);
  const dialog = useDialog(Boolean(editing), () => setEditing(null));
  const { request, cancel } = useLatestRequest();
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<{ data: CourseRow[]; count: number }>(`/api/admin/courses?page=${page}&search=${encodeURIComponent(search)}&sort=${sort}`);
      if (!result) return;
      setCourses(result.data); setCount(result.count); setError("");
      setLoading(false);
    } catch (error) { setLoading(false); throw error; }
  }, [page, search, sort, request]);
  useEffect(() => {
    const timer = window.setTimeout(() => { load().catch((caught) => setError(caught.message)); }, 0);
    return () => { window.clearTimeout(timer); cancel(); };
  }, [load, cancel]);
  async function save() {
    if (!editing) return;
    const response = await fetch("/api/admin/courses", { method: isNew ? "POST" : "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(editing) });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    setEditing(null); setPendingAction(null); setMessage(isNew ? "교과목을 추가했습니다." : "교과목을 수정했습니다."); await load();
  }
  async function remove(course: CourseRow) {
    const response = await fetch(`/api/admin/courses?id=${course.id}`, { method: "DELETE" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.message);
    setPendingAction(null); setMessage("교과목을 삭제했습니다."); await load();
  }
  return <AdminShell title="교과목 관리">
    {message && <AdminNotice>{message}</AdminNotice>}{error && <AdminNotice error>{error}</AdminNotice>}
    <div className={styles.toolbar}><input aria-label="교과목 검색" value={draftSearch} onChange={(event) => setDraftSearch(event.target.value)} placeholder="교과목명 또는 교수명" /><button onClick={() => { setPage(1); setSearch(draftSearch); }}>검색</button><select aria-label="정렬 기준" value={sort} onChange={(event) => { setPage(1); setSort(event.target.value as typeof sort); }}><option value="completion_type">이수구분순</option><option value="completion_area">이수영역순</option></select><button className={styles.secondary} onClick={() => { setEditing({ ...EMPTY, id: Date.now() }); setIsNew(true); }}>+ 교과목 추가</button></div>
    {loading && <p role="status">교과목을 불러오고 있습니다…</p>}{!loading && !error && !courses.length && <p>조건에 맞는 교과목이 없습니다.</p>}
    <div className={styles.tableWrap}><table className={styles.table}><thead><tr><th>교과목명</th><th>담당교수</th><th>이수구분</th><th>이수영역</th><th>학점</th><th>수강가격</th><th>정원</th><th>수강인원</th><th>관리</th></tr></thead><tbody>{courses.map((course) => <tr key={course.id}><td>{course.course_name}</td><td>{course.professor}</td><td>{course.completion_type}</td><td>{course.completion_area}</td><td>{course.credits}</td><td>₩{formatPrice(Number(course.price))}</td><td>{course.capacity}</td><td>{course.cart_count ?? 0}명</td><td><button onClick={() => { setEditing({ ...course }); setIsNew(false); }}>수정</button><button onClick={() => setPendingAction({ type: "delete", course })}>삭제</button></td></tr>)}</tbody></table></div>
    <div className={styles.pagination}><button disabled={page === 1} onClick={() => setPage((current) => current - 1)}>이전</button><span>{page} / {Math.max(1, Math.ceil(count / 20))}</span><button disabled={page >= Math.ceil(count / 20)} onClick={() => setPage((current) => current + 1)}>다음</button></div>
    {editing && <div className={styles.modalLayer} role="dialog" aria-modal="true" aria-labelledby="admin-course-title"><div ref={dialog} tabIndex={-1} className={styles.modal}><h2 id="admin-course-title">{isNew ? "교과목 추가" : "교과목 수정"}</h2><div className={styles.form}>{NUMBER_FIELDS.map(([key, label]) => <label key={key}>{label}<input type="number" value={Number(editing[key] ?? 0)} disabled={!isNew && key === "id"} onChange={(event) => setEditing({ ...editing, [key]: Number(event.target.value) })} /></label>)}{TEXT_FIELDS.map(([key, label]) => <label key={key}>{label}<input value={String(editing[key] ?? "")} onChange={(event) => setEditing({ ...editing, [key]: event.target.value })} /></label>)}<label>원어강의<select value={editing.foreign_language ? "true" : "false"} onChange={(event) => setEditing({ ...editing, foreign_language: event.target.value === "true" })}><option value="false">아니오</option><option value="true">예</option></select></label><div className={styles.formActions}><button className={styles.secondary} onClick={() => setEditing(null)}>취소</button><button onClick={() => setPendingAction({ type: "save" })}>저장</button></div></div></div></div>}
    <ConfirmDialog open={pendingAction !== null} title={pendingAction?.type === "delete" ? "교과목 삭제" : isNew ? "교과목 추가" : "교과목 수정"} description={pendingAction?.type === "delete" ? `“${pendingAction.course.course_name}” 교과목을 삭제하시겠습니까? 삭제 후에는 복구할 수 없습니다.` : isNew ? "입력한 내용으로 새 교과목을 추가하시겠습니까?" : "변경한 교과목 정보를 저장하시겠습니까?"} confirmLabel={pendingAction?.type === "delete" ? "삭제" : "저장"} danger={pendingAction?.type === "delete"} onCancel={() => setPendingAction(null)} onConfirm={() => pendingAction?.type === "delete" ? remove(pendingAction.course) : save()} />
  </AdminShell>;
}
