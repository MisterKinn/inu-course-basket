// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { useLatestRequest } from "@/hooks/use-latest-request";
import { deferred } from "./fixtures";
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
test("obsolete responses cannot replace the latest search result", async () => {
  const first = deferred<Response>();
  vi.stubGlobal("fetch", vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(Response.json({ id: 2 })));
  const { result } = renderHook(() => useLatestRequest());
  let old!: Promise<unknown>;
  act(() => { old = result.current.request("/old"); });
  await expect(result.current.request("/new")).resolves.toEqual({ id: 2 });
  first.resolve(Response.json({ id: 1 }));
  await expect(old).resolves.toBeUndefined();
});
test("unmount cancels pending reads", async () => {
  const pending = deferred<Response>();
  vi.stubGlobal("fetch", vi.fn().mockReturnValue(pending.promise));
  const { result, unmount } = renderHook(() => useLatestRequest());
  const task = result.current.request("/test");
  unmount();
  pending.resolve(Response.json({ id: 1 }));
  await expect(task).resolves.toBeUndefined();
});
