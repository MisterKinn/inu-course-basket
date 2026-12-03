import { expect, test, type Page } from "@playwright/test";
import { courseRow } from "../fixtures";

async function fixture(page: Page, signedIn = false) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const user = { id: "11111111-1111-4111-8111-111111111111", email: "student@example.test", user_metadata: { full_name: "테스트 학생" }, app_metadata: {}, aud: "authenticated", created_at: "2026-01-01T00:00:00Z" };
  const cart = new Set<number>();
  const state = { cart, orders: [] as object[], failAccount: false };
  if (signedIn) {
    const payload = Buffer.from(JSON.stringify({ sub: user.id, exp: Math.floor(Date.now() / 1000) + 3600 })).toString("base64url");
    await page.addInitScript(({ key, session }) => localStorage.setItem(key, JSON.stringify(session)), {
      key: `sb-${new URL(base).hostname.split(".")[0]}-auth-token`,
      session: { access_token: `eyJhbGciOiJIUzI1NiJ9.${payload}.fixture`, refresh_token: "fixture-refresh", expires_at: Math.floor(Date.now() / 1000) + 3600, expires_in: 3600, token_type: "bearer", user },
    });
  }
  await page.route(`${base}/**`, async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    if (state.failAccount && url.pathname.endsWith("/orders")) return route.fulfill({ status: 500, json: { message: "계정 조회 실패" } });
    let result: unknown = [];
    if (url.pathname.includes("/auth/v1/user")) result = user;
    else if (url.pathname.endsWith("/courses")) result = [courseRow];
    else if (url.pathname.endsWith("/orders")) result = state.orders;
    else if (url.pathname.endsWith("/cart_items")) {
      if (method === "POST") cart.add(route.request().postDataJSON().course_id);
      if (method === "DELETE") {
        const id = url.searchParams.get("course_id");
        if (id) cart.delete(Number(id.replace("eq.", ""))); else cart.clear();
      }
      result = [...cart].map((course_id) => ({ course_id }));
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(result) });
  });
  return state;
}

test("browse, search, details and unauthenticated cart login", async ({ page }) => {
  await fixture(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "철학 입문", exact: true })).toBeVisible();
  await page.getByPlaceholder("듣고 싶은 교과목을 검색하세요").fill("philosophy");
  await expect(page.getByRole("heading", { name: "철학 입문", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "자세히 ↗" }).click();
  await expect(page.getByRole("dialog")).toContainText("INU001");
  await page.getByRole("dialog").getByRole("button", { name: /^(×|상세창 닫기)$/ }).last().click();
  await page.getByRole("button", { name: "+ 장바구니 담기", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Google로 계속하기");
});

test("cart appears on first navigation and payer validation preserves contents", async ({ page }) => {
  await fixture(page, true);
  await page.goto("/");
  await expect(page.getByText("테스트 학생", { exact: true })).toBeAttached();
  await page.getByRole("button", { name: "+ 장바구니 담기", exact: true }).click();
  await page.getByRole("link", { name: /장바구니/ }).click();
  await expect(page.getByRole("button", { name: "철학 입문 ↗" })).toBeVisible();
  await expect(page.getByText("₩150,000").first()).toBeVisible();
  await page.getByRole("button", { name: "수강 신청 및 결제" }).click();
  await page.getByLabel("이름", { exact: true }).fill("");
  await page.getByRole("button", { name: "결제하기", exact: true }).click();
  await expect(page.getByText("이름을 입력해 주세요.")).toBeVisible();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await page.getByRole("button", { name: "전체 삭제", exact: true }).click();
  await expect(page.getByText("아직 담긴 교과목이 없습니다.")).toBeVisible();
});

test("invalid payment callback is shown without confirmation", async ({ page }) => {
  await fixture(page);
  await page.goto("/payment/success");
  await expect(page.getByRole("heading", { name: "결제 결과 정보가 올바르지 않습니다." })).toBeVisible();
});

test("admin endpoints reject missing session", async ({ request }) => {
  for (const endpoint of ["courses", "orders", "users", "stats", "overview"]) {
    expect((await request.get(`/api/admin/${endpoint}`)).status()).toBe(401);
  }
});

test("dialog traps focus, restores trigger, and mobile page does not overflow", async ({ page }, testInfo) => {
  await fixture(page);
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "자세히 ↗" });
  await trigger.click();
  await page.getByRole("dialog").screenshot({ path: testInfo.outputPath("dialog.png") });
  for (let index = 0; index < 6; index++) {
    await page.keyboard.press("Tab");
    expect(await page.getByRole("dialog").evaluate((element) => element.contains(document.activeElement))).toBe(true);
  }
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("admin course editing confirms, saves, and keeps referenced deletion errors visible", async ({ page }, testInfo) => {
  await fixture(page);
  let course = { ...courseRow, cart_count: 1 };
  let writes = 0;
  await page.route("**/api/admin/**", async (route) => {
    const request = route.request();
    if (request.url().includes("/session")) return route.fulfill({ json: { authenticated: true } });
    if (request.method() === "PATCH") { course = { ...course, ...request.postDataJSON() }; writes++; return route.fulfill({ json: course }); }
    if (request.method() === "DELETE") return route.fulfill({ status: 409, json: { message: "장바구니 또는 신청내역에서 참조 중인 교과목입니다." } });
    return route.fulfill({ json: { data: [course], count: 1, page: 1 } });
  });
  await page.goto("/admin/courses");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "수정", exact: true }).click();
  await page.getByLabel("교과목명", { exact: true }).fill("수정된 철학 입문");
  await page.getByRole("button", { name: "저장", exact: true }).click();
  await page.getByRole("alertdialog").screenshot({ path: testInfo.outputPath("admin-confirm.png") });
  await page.getByRole("alertdialog").getByRole("button", { name: "저장", exact: true }).click();
  await expect(page.getByRole("cell", { name: "수정된 철학 입문", exact: true })).toBeVisible();
  expect(writes).toBe(1);
  await page.getByRole("button", { name: "삭제", exact: true }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "삭제", exact: true }).click();
  await expect(page.getByRole("alertdialog").getByRole("alert")).toContainText("참조 중인 교과목");
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "취소", exact: true }).click();
});

test("payment approval refreshes orders and a replay returns the same order", async ({ page }) => {
  const state = await fixture(page, true);
  let approvals = 0;
  await page.route("**/api/payment/confirm", async (route) => {
    approvals++;
    state.orders = [{ id: "11111111-1111-4111-8111-111111111111", ordered_at: "2026-11-25T00:00:00Z", total_credits: 3, total_price: 150000, status: "completed", order_items: [{ course_id: 1, course_name: "철학 입문", professor: "김교수", credits: 3, price: 150000 }] }];
    await route.fulfill({ json: { orderId: "same-order", totalAmount: 150000 } });
  });
  for (let repeat = 0; repeat < 2; repeat++) {
    await page.goto("/payment/success?paymentKey=fixture&orderId=INU-fixture&amount=150000");
    await expect(page).toHaveURL(/\/orders$/);
    await expect(page.getByRole("button", { name: /철학 입문/ })).toBeVisible();
  }
  expect(approvals).toBe(2);
});

test("approved payment with account refresh failure stays approved", async ({ page }) => {
  const state = await fixture(page, true);
  await page.route("**/api/payment/confirm", async (route) => {
    state.failAccount = true;
    await route.fulfill({ json: { orderId: "same-order", totalAmount: 150000 } });
  });
  await page.goto("/payment/success?paymentKey=fixture&orderId=INU-fixture&amount=150000");
  await expect(page.getByRole("heading", { name: "수강 신청이 완료되었습니다!" })).toBeVisible();
  await expect(page.getByText("결제와 주문 저장은 완료되었습니다. 신청내역을 다시 불러와 주세요.")).toBeVisible();
});

test("expired payment session cannot call confirmation", async ({ page }) => {
  await fixture(page);
  let approvals = 0;
  await page.route("**/api/payment/confirm", async (route) => { approvals++; await route.fulfill({ json: {} }); });
  await page.goto("/payment/success?paymentKey=fixture&orderId=INU-fixture&amount=150000");
  await expect(page.getByRole("heading", { name: "로그인이 만료되었습니다." })).toBeVisible();
  expect(approvals).toBe(0);
});
