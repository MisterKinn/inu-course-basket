import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createAdminSessionToken, verifyAdminSessionToken, passwordsMatch } from "@/lib/admin-auth";

beforeEach(() => {
  vi.stubEnv("ADMIN_SESSION_SECRET", "fixture-only-session-secret-at-least-32-chars");
  vi.stubEnv("ADMIN_PASSWORD", "fixture-only-password");
  vi.useFakeTimers(); vi.setSystemTime(new Date("2026-11-25T00:00:00Z"));
});
afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });
test("signed cookie validates and expires after eight hours", () => {
  const token = createAdminSessionToken();
  expect(verifyAdminSessionToken(token)).toBe(true);
  vi.advanceTimersByTime(8 * 3600 * 1000);
  expect(verifyAdminSessionToken(token)).toBe(false);
});
test("tampered and absent cookies are rejected", () => {
  expect(verifyAdminSessionToken()).toBe(false);
  expect(verifyAdminSessionToken(createAdminSessionToken() + "x")).toBe(false);
});
test("password comparison accepts only exact match", () => {
  expect(passwordsMatch("fixture-only-password")).toBe(true);
  expect(passwordsMatch("wrong")).toBe(false);
});
