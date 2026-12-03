import { expect, test } from "vitest";
import { toCsv } from "@/lib/csv";
test("CSV quotes separators and escapes spreadsheet formulas without changing numbers", () => {
  expect(toCsv([["=1+1", "a,b", 'say "hi"', -1, null]])).toBe('"\'=1+1","a,b","say ""hi""","-1",""');
  expect(toCsv([[" @SUM(A1)"]])).toBe('"\' @SUM(A1)"');
});
