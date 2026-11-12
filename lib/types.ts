import type { User } from "@supabase/supabase-js";

export type Course = {
  id: number;
  category: string;
  area: string;
  code: string;
  name: string;
  englishName: string;
  professor: string;
  room: string;
  periodSchedule: string;
  timeSchedule: string;
  periodType: string;
  price: number;
  unitPrice: number;
  credits: number;
  hours: number;
  theory: number;
  practice: number;
  capacity: number;
  classDivision: string;
  classType: string;
  grading: string;
  nativeLanguage: string;
};

export type CourseRow = {
  id: number;
  completion_type: string;
  completion_area: string;
  course_code: string;
  course_name: string;
  course_name_en: string | null;
  professor: string | null;
  classroom: string | null;
  schedule_period: string | null;
  schedule_time: string | null;
  period_type: string | null;
  price: number;
  unit_price: number;
  credits: number;
  hours: number;
  theory_hours: number;
  practice_hours: number;
  capacity: number;
  class_division: string | null;
  class_type: string | null;
  grading: string | null;
  foreign_language: boolean;
};

export type OrderItem = {
  courseId: number | null;
  name: string;
  professor: string;
  credits: number;
  price: number;
};

export type Order = {
  id: string;
  createdAt: string;
  items: OrderItem[];
  totalCredits: number;
  totalPrice: number;
  status: "pending" | "completed" | "cancelled";
};

export type AppUser = {
  id: string;
  name: string;
  email: string;
  avatar?: string;
};

export function toCourse(row: CourseRow): Course {
  return {
    id: Number(row.id),
    category: row.completion_type,
    area: row.completion_area,
    code: row.course_code,
    name: row.course_name,
    englishName: row.course_name_en ?? "",
    professor: row.professor ?? "미정",
    room: row.classroom ?? "",
    periodSchedule: row.schedule_period ?? "",
    timeSchedule: row.schedule_time ?? "",
    periodType: row.period_type ?? "",
    price: Number(row.price),
    unitPrice: Number(row.unit_price),
    credits: row.credits,
    hours: row.hours,
    theory: row.theory_hours,
    practice: row.practice_hours,
    capacity: row.capacity,
    classDivision: row.class_division ?? "",
    classType: row.class_type ?? "",
    grading: row.grading ?? "",
    nativeLanguage: row.foreign_language ? "Y" : "N",
  };
}

export function toAppUser(user: User): AppUser {
  return {
    id: user.id,
    name: user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "INU 사용자",
    email: user.email ?? "",
    avatar: user.user_metadata?.avatar_url,
  };
}

export function formatPrice(price: number) {
  return new Intl.NumberFormat("ko-KR").format(price);
}
