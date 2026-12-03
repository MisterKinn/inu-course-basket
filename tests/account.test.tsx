// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { AppProvider, useApp } from "@/contexts/app-context";
import { courseRow, deferred } from "./fixtures";

const mocks = vi.hoisted(() => ({ cart: vi.fn(), orders: vi.fn(), insert: vi.fn(), getUser: vi.fn(), signOut: vi.fn(), listener: null as null | ((event: string, session: unknown) => void) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@/lib/supabase/client", () => ({ getSupabaseBrowserClient: () => ({
  auth: { getUser: mocks.getUser, signOut: mocks.signOut, onAuthStateChange: (listener: typeof mocks.listener) => { mocks.listener = listener; return { data: { subscription: { unsubscribe: vi.fn() } } }; } },
  from: (table: string) => ({
    select: () => ({ order: () => Promise.resolve({ data: [courseRow], error: null }), eq: () => table === "cart_items" ? mocks.cart() : { order: mocks.orders } }),
    insert: mocks.insert,
  }),
}) }));
const user = { id: "u1", email: "student@example.test", user_metadata: {} };
function Consumer() {
  const app = useApp();
  return <><output data-testid="state">{JSON.stringify({ user: app.user?.id ?? null, ids: app.cartIds, loading: app.loading })}</output>
    <button onClick={() => void app.logout()}>logout</button><button onClick={() => void app.refreshAccount()}>refresh</button>
    <button onClick={() => void app.toggleCart(app.courses[0])}>add</button></>;
}
const state = () => JSON.parse(screen.getByTestId("state").textContent!);
beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user } });
  mocks.cart.mockReset().mockResolvedValue({ data: [], error: null });
  mocks.orders.mockResolvedValue({ data: [], error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
});
afterEach(cleanup);
async function mount() {
  render(<AppProvider><Consumer /></AppProvider>);
  await waitFor(() => expect(state().loading).toBe(false));
}
test("initial loading waits for cart and first add updates state without reload", async () => {
  const pending = deferred<{ data: { course_id: number }[]; error: null }>();
  mocks.cart.mockReturnValueOnce(pending.promise);
  render(<AppProvider><Consumer /></AppProvider>);
  await waitFor(() => expect(state().user).toBe("u1"));
  expect(state().loading).toBe(true);
  await act(async () => pending.resolve({ data: [], error: null }));
  await waitFor(() => expect(state().loading).toBe(false));
  fireEvent.click(screen.getByText("add"));
  await waitFor(() => expect(state().ids).toEqual([1]));
});
test("late refresh cannot restore a logged-out account's cart", async () => {
  await mount();
  const pending = deferred<{ data: { course_id: number }[]; error: null }>();
  mocks.cart.mockReturnValueOnce(pending.promise);
  fireEvent.click(screen.getByText("refresh"));
  fireEvent.click(screen.getByText("logout"));
  await waitFor(() => expect(state().user).toBe(null));
  await act(async () => pending.resolve({ data: [{ course_id: 1 }], error: null }));
  expect(state().ids).toEqual([]);
});

test("double add while saving sends one write and stale reads cannot erase it", async () => {
  await mount();
  const read = deferred<{ data: { course_id: number }[]; error: null }>();
  const write = deferred<{ error: null }>();
  mocks.cart.mockReturnValueOnce(read.promise);
  mocks.insert.mockReturnValueOnce(write.promise);
  fireEvent.click(screen.getByText("refresh"));
  fireEvent.click(screen.getByText("add")); fireEvent.click(screen.getByText("add"));
  expect(mocks.insert).toHaveBeenCalledTimes(1);
  await act(async () => write.resolve({ error: null }));
  await act(async () => read.resolve({ data: [], error: null }));
  expect(state().ids).toEqual([1]);
});

test("a pending write cannot populate the next user's account", async () => {
  await mount();
  const write = deferred<{ error: null }>();
  mocks.insert.mockReturnValueOnce(write.promise);
  fireEvent.click(screen.getByText("add"));
  act(() => mocks.listener?.("SIGNED_IN", { user: { ...user, id: "u2" } }));
  await waitFor(() => expect(state().user).toBe("u2"));
  await act(async () => write.resolve({ error: null }));
  expect(state().ids).toEqual([]);
});

test("adding before the initial account read finishes still retains existing cart rows", async () => {
  const read = deferred<{ data: { course_id: number }[]; error: null }>();
  mocks.cart.mockReturnValueOnce(read.promise).mockResolvedValue({ data: [{ course_id: 2 }, { course_id: 1 }], error: null });
  render(<AppProvider><Consumer /></AppProvider>);
  await waitFor(() => expect(state().user).toBe("u1"));
  fireEvent.click(screen.getByText("add"));
  await waitFor(() => expect(state().ids).toEqual([2, 1]));
  await act(async () => read.resolve({ data: [{ course_id: 2 }], error: null }));
  expect(state().ids).toEqual([2, 1]);
});
