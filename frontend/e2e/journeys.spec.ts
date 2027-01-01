import { expect, test } from "@playwright/test";
import { Shop, expectNoSidewaysScroll, login } from "./helpers";

let shop: Shop;
test.beforeAll(async () => {
  shop = await Shop.open();
});

const TEXT = {
  en: { complete: "Complete Sale", openShift: "Open shift", close: "Count and close", confirmClose: "Close shift", counted: "Counted cash", opening: "Cash in the drawer now", matches: "The drawer matches." },
  ar: { complete: "إتمام", openShift: "فتح الوردية", close: "عدّ الدرج والإغلاق", confirmClose: "إغلاق الوردية", counted: "النقدية الفعلية", opening: "النقدية في الدرج الآن", matches: "الدرج مطابق." },
};

for (const language of ["en", "ar"] as const) {
  const text = TEXT[language];

  test(`open a shift, sell, return and close it (${language})`, async ({ page }) => {
    const name = `Shift ${language}`;
    const id = await shop.medicine(name, 10, 100);
    await login(page, language);

    await page.goto("/#/shifts");
    await page.getByLabel(text.opening).fill("100");
    await page.getByRole("button", { name: text.openShift }).click();
    await expect(page.getByRole("button", { name: text.close })).toBeVisible();

    await page.goto("/#/pos");
    const scanner = page.locator(".pos-scanner input");
    await scanner.fill(name);
    await expect(page.getByText(name).first()).toBeVisible();
    await scanner.press("Enter");
    await expect(page.locator(".pos-cart")).toContainText("30.00");

    // The cart survives a refresh
    await page.reload();
    await expect(page.locator(".pos-cart")).toContainText("30.00");
    await page.getByRole("button", { name: text.complete }).click();
    await expect(page.getByRole("dialog")).toContainText("30.00");
    await page.screenshot({ path: `e2e-shots/receipt-${language}.png` });
    await page.keyboard.press("Escape");
    expect(await shop.stock(id)).toBe(80);

    // One box came from two batches: 10 and 20 tablets. Returning the 20 refunds 20.00.
    const [sale] = await shop.get<Array<{ id: string }>>("/sales?limit=1");
    await page.goto(`/#/sales/${sale.id}`);
    const dialog = page.getByRole("dialog").last();
    await expect(dialog).toContainText("20.00");
    await page.screenshot({ path: `e2e-shots/sale-${language}.png` });
    await dialog.getByRole("row").filter({ hasText: "20.00" }).getByRole("button").click();
    const form = page.getByRole("dialog").last();
    await form.locator("input[type=number]").fill("20");
    await form.locator(".modal-foot button").last().click();
    await page.getByRole("dialog").last().locator(".modal-foot button").last().click();
    await expect(page.getByRole("dialog").last()).toContainText("20.00");
    await expect.poll(() => shop.stock(id)).toBe(100);

    await page.goto("/#/shifts");
    await page.reload();
    await page.getByRole("button", { name: text.close }).click();
    await page.getByLabel(text.counted).fill("110");
    await page.getByRole("button", { name: text.confirmClose }).click();
    await expect(page.getByText(text.matches)).toBeVisible();
    await page.screenshot({ path: `e2e-shots/shift-${language}.png` });
  });
}

test("a cashier needs approval for a large discount and sees no management screens", async ({ page }) => {
  await shop.post("/users", { username: "cashier", full_name: "Cashier", password: "cashier-password", role: "cashier" });
  const id = await shop.medicine("Discounted", 90);
  await login(page, "en", "cashier", "cashier-password");
  await expect(page.locator("aside")).not.toContainText("Activity Log");
  await page.goto("/#/audit");
  await expect(page.getByRole("heading", { name: "Activity Log" })).toHaveCount(0);

  await page.goto("/#/pos");
  await page.locator(".pos-scanner input").fill("Discounted");
  await expect(page.getByText("Discounted").first()).toBeVisible();
  await page.locator(".pos-scanner input").press("Enter");
  await page.locator(".pos-cart input[type=number]").last().fill("15");
  await page.getByRole("button", { name: "Complete Sale" }).click();
  await page.getByLabel("Manager username").fill("owner");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Approve and complete sale" }).click();
  await expect(page.getByRole("dialog")).toContainText("wrong");
  expect(await shop.stock(id)).toBe(90);
  await page.getByLabel("Password").fill("owner-password");
  await page.getByRole("button", { name: "Approve and complete sale" }).click();
  await expect.poll(() => shop.stock(id)).toBe(60);
});

test("a sale whose answer was lost is not recorded twice", async ({ page }) => {
  const id = await shop.medicine("Lost answer", 90);
  await login(page, "en");
  await page.goto("/#/pos");
  await page.locator(".pos-scanner input").fill("Lost answer");
  await expect(page.getByText("Lost answer").first()).toBeVisible();
  await page.locator(".pos-scanner input").press("Enter");
  // The server saves the sale, then the connection drops before the till hears about it
  await page.route("**/sales", async (route) => {
    await route.fetch();
    await route.abort();
  }, { times: 1 });
  const complete = page.getByRole("button", { name: "Complete Sale" });
  await complete.click();
  await expect.poll(() => shop.stock(id)).toBe(60);
  await expect(complete).toBeEnabled();
  await page.reload();
  await complete.click();
  await expect(page.getByRole("dialog")).toContainText("30.00");
  expect(await shop.stock(id)).toBe(60);
});

test("receive part of an order", async ({ page }) => {
  const id = await shop.medicine("Ordered");
  const supplier = await shop.post("/suppliers", { name: "E2E Supplier" });
  await shop.post("/purchases", { supplier_id: supplier.id, items: [{ medicine_id: id, quantity: 10, unit_price: "0.5" }] });
  await login(page, "en");
  await page.goto("/#/purchases");
  await page.getByRole("row").filter({ hasText: "E2E Supplier" }).getByRole("button", { name: /receive/i }).click();
  const dialog = page.getByRole("dialog").last();
  await page.screenshot({ path: "e2e-shots/receive.png" });
  await dialog.locator("input[type=number]").first().fill("4");
  await dialog.locator("input[type=date]").first().fill("2031-05-01");
  await dialog.locator(".modal-foot button").last().click();
  await page.getByRole("dialog").last().locator(".modal-foot button").last().click();
  await expect.poll(() => shop.stock(id)).toBe(4);
  await expect(page.getByRole("row").filter({ hasText: "E2E Supplier" })).toContainText(/part/i);
});

test("enter opening stock with a count", async ({ page }) => {
  const id = await shop.medicine("Counted", 10);
  await login(page, "en");
  await page.goto("/#/stock_counts");
  await page.getByRole("button", { name: "New count" }).click();
  await page.getByLabel("Name").fill("Opening stock");
  await page.getByRole("button", { name: "Start counting" }).click();
  await page.getByRole("combobox").fill("Counted");
  await page.getByRole("option", { name: /Counted/ }).click();
  await page.getByLabel("Box").fill("2");
  await page.getByLabel("Tablet").fill("5");
  await page.getByRole("button", { name: "Save (65)" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Counted" })).toContainText("+55");
  await page.screenshot({ path: "e2e-shots/count.png" });
  expect(await shop.stock(id)).toBe(10);
  await page.getByRole("button", { name: "Post to stock" }).click();
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect.poll(() => shop.stock(id)).toBe(65);
});

test("money owed to a customer is paid out", async ({ page }) => {
  const id = await shop.medicine("Owed", 90);
  const customer = await shop.post("/customers", { name: "Owed Customer" });
  await shop.patch(`/customers/${customer.id}/credit`, { credit_status: "active", credit_limit: "500" });
  const sale = await shop.post<{ items: Array<{ id: string }> }>("/sales", { customer_id: customer.id, payment_method: "credit", items: [{ medicine_id: id, quantity: 1 }] });
  await shop.post(`/customers/${customer.id}/credit/payments`, { amount: "30" });
  await shop.post("/sales/returns", { sale_item_id: sale.items[0].id, quantity: 1 });
  await login(page, "en");
  await page.goto("/#/customers");
  await page.getByRole("row").filter({ hasText: "Owed Customer" }).getByRole("button").first().click();
  await page.getByRole("dialog").getByRole("tab", { name: /credit/i }).first().click();
  await page.getByRole("button", { name: "Pay out in cash" }).click();
  await page.getByRole("dialog").last().getByRole("button", { name: "Pay out in cash" }).click();
  await expect.poll(async () => Number((await shop.get<{ outstanding_balance: string }>(`/customers/${customer.id}/credit`)).outstanding_balance)).toBe(0);
});

const PAGES = ["dashboard", "pos", "shifts", "sales", "medicines", "inventory", "stock_counts", "purchases", "suppliers", "customers", "insurance", "financial", "controlled_reports", "alerts", "forecasts", "users", "audit", "settings"];

for (const [width, language] of [[1366, "ar"], [390, "ar"], [390, "en"]] as const) {
  test(`every screen opens at ${width}px (${language})`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && !/fonts\.g|ERR_/.test(m.text()) && problems.push(m.text()));
    await page.setViewportSize({ width, height: 844 });
    await login(page, language);
    for (const name of PAGES) {
      await page.goto(`/#/${name}`);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `e2e-shots/${name}-${width}-${language}.png` });
      await expect.soft(page.getByRole("main"), name).not.toContainText(/NaN|undefined|\b[a-z_]+\.[a-zA-Z_]+\.[a-zA-Z_]+\b/);
      await expectNoSidewaysScroll(page, name);
    }
    expect(problems).toEqual([]);
  });
}
