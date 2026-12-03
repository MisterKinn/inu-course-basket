import { expect, test } from "vitest";
import { courseInput, orderStatusInput, searchPattern } from "@/lib/admin-validation";
import { filterCourses, paginate } from "@/lib/catalog";
import { parsePaymentRequest } from "@/lib/payments/request";
import { readJsonObject } from "@/lib/http";
import { toCourse } from "@/lib/types";
import { courseRow } from "./fixtures";

test("search preserves Korean/English, professor and intersecting filters", () => {
  const courses = [toCourse(courseRow)];
  const filter = { query: "  PHILOSOPHY ", searchBy: "name" as const, category: "전체", area: "전체" };
  expect(filterCourses(courses, filter)).toEqual(courses);
  expect(filterCourses(courses, { ...filter, query: "김", searchBy: "professor" })).toEqual(courses);
  expect(filterCourses(courses, { ...filter, category: "기초교양" })).toEqual([]);
  expect(filterCourses(courses, { ...filter, area: "외국어" })).toEqual([]);
});
test("pagination clamps empty, shrinking and invalid pages", () => {
  expect(paginate([], 99)).toEqual({ page: 1, pageCount: 1, items: [] });
  expect(paginate([1, 2, 3], 99, 2)).toEqual({ page: 2, pageCount: 2, items: [3] });
  expect(paginate([1], NaN, 0).page).toBe(1);
});
test("admin course allowlist strips view-only fields and rejects invalid values", () => {
  expect(courseInput({ course_name: "수정", cart_count: 5, id: 10 }, false)).toEqual({ course_name: "수정" });
  for (const body of [{ price: -1 }, { credits: 1.5 }, { foreign_language: "false" }, { course_name: " " }, {}]) expect(() => courseInput(body, false)).toThrow();
  expect(courseInput(courseRow as unknown as Record<string, unknown>, true).id).toBe(1);
});
test("order status accepts only supported transitions and UUIDs", () => {
  expect(() => orderStatusInput({ id: "x", status: "completed" })).toThrow();
  expect(() => orderStatusInput({ id: "00000000-0000-4000-8000-000000000001", status: "pending" })).toThrow();
});
test("payment request rejects coercion, missing fields and unsafe amounts", () => {
  const valid = { paymentKey: "test", orderId: "INU-test", amount: 100 };
  expect(parsePaymentRequest(valid)).toEqual(valid);
  for (const body of [{ ...valid, amount: "100" }, { ...valid, amount: 0 }, { ...valid, amount: Infinity }, { ...valid, orderId: "bad/path" }, { ...valid, paymentKey: [] }]) expect(() => parsePaymentRequest(body)).toThrow();
});
test("malformed JSON and non-object bodies become input errors", async () => {
  for (const body of ["{", "null", "[]", "1"]) await expect(readJsonObject(new Request("https://test.local", { method: "POST", body }))).rejects.toThrow();
});
test("admin search quotes grammar delimiters and escapes wildcards", () => {
  expect(JSON.parse(searchPattern('인문,("기초")'))).toBe('%인문,("기초")%');
  expect(JSON.parse(searchPattern("100%_"))).toBe("%100\\%\\_%");
  expect(() => searchPattern("a".repeat(201))).toThrow();
});
