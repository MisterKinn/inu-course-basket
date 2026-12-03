"use client";

import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { toCourse, type Course, type CourseRow } from "@/lib/types";

export function useCourses() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    (async () => {
      const client = getSupabaseBrowserClient();
      if (!client) throw new Error("Supabase 연결 환경 변수가 없습니다.");
      const { data, error } = await client.from("courses").select("*").order("id");
      if (error) throw error;
      if (active) setCourses((data as CourseRow[] ?? []).map(toCourse));
    })().catch((error) => {
      if (active) setError(`과목 데이터를 불러오지 못했습니다: ${error.message}`);
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { courses, loading, error };
}
