import { beforeEach, expect, test, vi } from "vitest";
import { withAdmin } from "@/lib/admin-api";
import { InputError } from "@/lib/http";
import { POST } from "@/app/api/admin/session/route";
const mock = vi.hoisted(() => ({ session: vi.fn(), password: vi.fn() }));
vi.mock("@/lib/admin-auth", () => ({ hasAdminSession: mock.session, passwordsMatch: mock.password, ADMIN_COOKIE: "test_admin", createAdminSessionToken: () => "test-signed-session" }));
const request = new Request("https://fixture.test/api/admin");
beforeEach(() => { vi.clearAllMocks(); mock.session.mockResolvedValue(false); });
test("admin wrapper denies access before executing handler", async () => {
  const handler = vi.fn();
  expect((await withAdmin(handler)(request)).status).toBe(401);
  expect(handler).not.toHaveBeenCalled();
});
test("admin wrapper preserves success and maps only safe errors", async () => {
  mock.session.mockResolvedValue(true);
  expect((await withAdmin(async () => Response.json({ ok: true }))(request)).status).toBe(200);
  expect((await withAdmin(async () => { throw new InputError("bad input"); })(request)).status).toBe(400);
  const response = await withAdmin(async () => { throw new Error("private database detail"); })(request);
  expect(response.status).toBe(500); expect(await response.text()).not.toContain("private");
});
test("admin login rejects malformed input and uses HttpOnly strict cookies", async () => {
  const post = (body: unknown) => POST(new Request("https://fixture.test", { method: "POST", body: JSON.stringify(body) }));
  expect((await post({ password: 123 })).status).toBe(400);
  mock.password.mockReturnValue(false);
  expect((await post({ password: "incorrect" })).status).toBe(401);
  mock.password.mockReturnValue(true);
  const response = await post({ password: "fixture-only" });
  expect(response.status).toBe(200);
  expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  expect(response.headers.get("set-cookie")).toContain("SameSite=strict");
});
