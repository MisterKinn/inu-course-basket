import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST } from "@/app/api/payment/confirm/route";

const mocks = vi.hoisted(() => ({ auth: vi.fn(), cart: vi.fn(), existing: vi.fn(), rpc: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({
  auth: { getUser: mocks.auth },
  from: () => ({ select: () => ({ eq: mocks.cart }) }),
}) }));
vi.mock("@/lib/supabase/admin", () => ({ getSupabaseAdminClient: () => ({
  from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.existing }) }) }), rpc: mocks.rpc,
}) }));
const body = { paymentKey: "fixture-payment", orderId: "INU-fixture", amount: 150000 };
const request = (value: unknown = body, authenticated = true) => new Request("http://localhost/api/payment/confirm", {
  method: "POST", headers: authenticated ? { authorization: "Bearer fixture-token" } : {}, body: JSON.stringify(value),
});
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://fixture.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "fixture-anon");
  vi.stubEnv("TOSS_SECRET_KEY", "fixture-secret");
  mocks.auth.mockResolvedValue({ data: { user: { id: "u1" } }, error: null });
  mocks.cart.mockResolvedValue({ data: [{ courses: { price: 150000 } }], error: null });
  mocks.existing.mockReset().mockResolvedValue({ data: null, error: null });
  mocks.rpc.mockReset().mockResolvedValue({ data: "order-db-id", error: null });
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...body, totalAmount: body.amount, status: "DONE" })));
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
test("unauthenticated request is rejected before accessing payments", async () => {
  expect((await POST(request(body, false))).status).toBe(401); expect(fetch).not.toHaveBeenCalled();
});
test("expired user and amount mismatch cannot reach Toss", async () => {
  mocks.auth.mockResolvedValueOnce({ data: { user: null }, error: new Error("expired") });
  expect((await POST(request())).status).toBe(401);
  expect((await POST(request({ ...body, amount: 1 }))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
test("successful approval commits once through server RPC", async () => {
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ paymentKey: body.paymentKey, orderId: "order-db-id", totalAmount: 150000 });
  expect(mocks.rpc).toHaveBeenCalledTimes(1);
});
test("repeat callback returns saved order without recharging", async () => {
  mocks.existing.mockResolvedValue({ data: { id: "saved", user_id: "u1", total_price: 150000, toss_payment_key: body.paymentKey }, error: null });
  expect((await POST(request())).status).toBe(200);
  expect(fetch).not.toHaveBeenCalled(); expect(mocks.rpc).not.toHaveBeenCalled();
});
test("another user cannot reuse an order id", async () => {
  mocks.existing.mockResolvedValue({ data: { id: "saved", user_id: "u2", total_price: 150000, toss_payment_key: body.paymentKey }, error: null });
  expect((await POST(request())).status).toBe(409); expect(fetch).not.toHaveBeenCalled();
});
test("provider mismatch never writes an order", async () => {
  vi.mocked(fetch).mockResolvedValue(Response.json({ ...body, totalAmount: 1, status: "DONE" }));
  expect((await POST(request())).status).toBe(409); expect(mocks.rpc).not.toHaveBeenCalled();
});
test("processing payment is recovered by a matching provider lookup", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({ code: "ALREADY_PROCESSING_REQUEST" }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ ...body, totalAmount: 150000, status: "DONE" }));
  expect((await POST(request())).status).toBe(200); expect(fetch).toHaveBeenCalledTimes(2);
});

test("invalid JSON and amount types never contact the provider", async () => {
  expect((await POST(request({ ...body, amount: "150000" }))).status).toBe(400);
  expect((await POST(new Request("http://localhost/api/payment/confirm", { method: "POST", headers: { authorization: "Bearer fixture" }, body: "{" }))).status).toBe(400);
  expect(fetch).not.toHaveBeenCalled();
});
test("approval followed by database failure is reported distinctly", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.rpc.mockResolvedValue({ data: null, error: { message: "fixture storage failure" } });
  const response = await POST(request());
  expect(response.status).toBe(500);
  expect((await response.json()).message).toContain("결제는 승인되었지만");
});
test("concurrent RPC completion is recovered only for the matching owner/payment", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { message: "conflict" } });
  mocks.existing.mockResolvedValueOnce({ data: null, error: null }).mockResolvedValueOnce({ data: { id: "saved", user_id: "u1", total_price: 150000, toss_payment_key: body.paymentKey }, error: null });
  expect((await POST(request())).status).toBe(200);
});

test("a perpetually processing provider is retried only four times", async () => {
  vi.useFakeTimers();
  try {
    vi.mocked(fetch).mockImplementation(async () => Response.json({ code: "ALREADY_PROCESSING_REQUEST" }, { status: 409 }));
    const pending = POST(request());
    await vi.runAllTimersAsync();
    expect((await pending).status).toBe(500);
    expect(fetch).toHaveBeenCalledTimes(8); // four approvals + four read-only lookups
    expect(mocks.rpc).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});
