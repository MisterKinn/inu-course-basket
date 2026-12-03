import { afterEach, expect, test, vi } from "vitest";
import { confirmPayment } from "@/lib/payments/client";
import { deferred } from "./fixtures";
const auth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/client", () => ({ getSupabaseBrowserClient: () => ({ auth: { getSession: auth } }) }));
afterEach(() => vi.unstubAllGlobals());
const request = { paymentKey: "fixture", orderId: "INU-fixture", amount: 100 };
test("simultaneous callbacks share only their in-flight approval", async () => {
  auth.mockResolvedValue({ data: { session: { user: { id: "u1" }, access_token: "fixture-token" } } });
  const pending = deferred<Response>();
  const fetcher = vi.fn().mockReturnValueOnce(pending.promise).mockResolvedValue(Response.json({}));
  vi.stubGlobal("fetch", fetcher);
  const first = confirmPayment(request); const second = confirmPayment(request);
  await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(1));
  pending.resolve(Response.json({})); await Promise.all([first, second]);
  await confirmPayment(request);
  expect(fetcher).toHaveBeenCalledTimes(2);
});
test("expired sessions cannot send approval requests", async () => {
  auth.mockResolvedValue({ data: { session: null } });
  vi.stubGlobal("fetch", vi.fn());
  await expect(confirmPayment(request)).rejects.toThrow("로그인이 만료");
  expect(fetch).not.toHaveBeenCalled();
});
