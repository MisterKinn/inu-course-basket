import { expect, test, vi } from "vitest";
import { queryPages } from "@/lib/query-pages";

test("paged reads include records beyond a single page", async () => {
  const source = Array.from({ length: 1201 }, (_, id) => id);
  const read = vi.fn(async (from: number, to: number) => ({ data: source.slice(from, to + 1), error: null }));
  expect(await queryPages(read)).toEqual(source);
  expect(read).toHaveBeenCalledTimes(3);
});
test("a later page failure is never returned as partial statistics", async () => {
  const read = vi.fn().mockResolvedValueOnce({ data: [1, 2], error: null }).mockResolvedValueOnce({ data: null, error: new Error("unavailable") });
  await expect(queryPages(read, 2)).rejects.toThrow("unavailable");
});
