import { expect, test } from "vitest";
import { toCourse, formatPrice, toAppUser } from "@/lib/types";
import type { User } from "@supabase/supabase-js";
import { courseRow } from "./fixtures";

test("course mapping preserves price, credits and nullable display defaults", () => {
  const result = toCourse({ ...courseRow, professor: null });
  expect(result).toMatchObject({ id: 1, name: "철학 입문", price: 150000, credits: 3, professor: "미정", room: "", nativeLanguage: "N" });
  expect(toCourse({ ...courseRow, foreign_language: true }).nativeLanguage).toBe("Y");
  expect(formatPrice(150000)).toBe("150,000");
});
test("profile fallback uses email when Google full_name is absent", () => {
  expect(toAppUser({ id: "u1", email: "student@example.test", user_metadata: {} } as User)).toMatchObject({ id: "u1", name: "student" });
});
