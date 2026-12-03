import type { CourseRow } from "@/lib/types";

export const courseRow: CourseRow = {
  id: 1, completion_type: "핵심교양", completion_area: "(핵심)인문", course_code: "INU001",
  course_name: "철학 입문", course_name_en: "Introduction to Philosophy", professor: "김교수",
  classroom: null, schedule_period: null, schedule_time: null, period_type: null,
  price: 150000, unit_price: 50000, credits: 3, hours: 3, theory_hours: 3,
  practice_hours: 0, capacity: 30, class_division: null, class_type: null, grading: "상대평가", foreign_language: false,
};

export function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
