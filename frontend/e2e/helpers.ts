import { APIRequestContext, Page, expect, request } from "@playwright/test";

const API = "http://127.0.0.1:8011";

/** Prepares data through the API as the owner. */
export class Shop {
  private constructor(private api: APIRequestContext) {}

  static async open() {
    const anonymous = await request.newContext({ baseURL: API });
    const r = await anonymous.post("/auth/login", { form: { username: "owner", password: "owner-password" } });
    const { access_token } = await r.json();
    return new Shop(await request.newContext({ baseURL: API, extraHTTPHeaders: { Authorization: `Bearer ${access_token}` } }));
  }

  async post<T = { id: string }>(url: string, data: unknown = {}): Promise<T> {
    const r = await this.api.post(url, { data });
    expect(r.ok(), `${url}: ${await r.text()}`).toBeTruthy();
    return r.json();
  }

  async patch(url: string, data: unknown) {
    expect((await this.api.patch(url, { data })).ok()).toBeTruthy();
  }

  async get<T>(url: string): Promise<T> {
    return (await this.api.get(url)).json();
  }

  /** A medicine sold by the box (30.00) or the tablet (1.00), with one batch per quantity. */
  async medicine(name: string, ...tablets: number[]) {
    const unit = (en: string, ar: string, factor: number, price: string, main: boolean) => ({
      unit_name_en: en, unit_name_ar: ar, conversion_factor: factor, selling_price: price, purchase_price: main ? "15" : "0.5",
      is_base_unit: factor === 1, is_default_dispense: main,
    });
    const med = await this.post<{ id: string }>("/medicines", {
      name, name_ar: `دواء ${name}`, selling_price: "30", purchase_price: "15", base_unit_name: "Tablet", minimum_stock: 0,
      package_units: [unit("Tablet", "قرص", 1, "1", false), unit("Box", "علبة", 30, "30", true)],
    });
    for (const [i, quantity] of tablets.entries()) {
      await this.post(`/medicines/${med.id}/batches`, { batch_number: `B${i}`, expiry_date: `203${i}-01-01`, quantity, purchase_price: "0.5" });
    }
    return med.id;
  }

  stock = async (id: string) => (await this.get<{ total_stock: number }>(`/medicines/${id}`)).total_stock;
}

export async function login(page: Page, language: "en" | "ar", username = "owner", password = "owner-password") {
  await page.addInitScript((l) => localStorage.setItem("pharmacy_lang", l), language);
  await page.goto("/");
  await page.locator("input").nth(0).fill(username);
  await page.locator("input[type=password]").fill(password);
  await page.keyboard.press("Enter");
  await expect(page.locator("aside")).toBeVisible();
}

/** Nothing is cut off at the side; wide tables scroll inside their own box. */
export async function expectNoSidewaysScroll(page: Page, name: string) {
  const cut = await page.evaluate(() => {
    const scrolls = (e: Element | null): boolean =>
      !!e && e !== document.body && (/(auto|scroll)/.test(getComputedStyle(e).overflowX) || scrolls(e.parentElement));
    return Array.from(document.querySelectorAll(".shell-content *"))
      .filter((e) => {
        const box = e.getBoundingClientRect();
        return box.width > 0 && (box.left < -1 || box.right > window.innerWidth + 1) && !scrolls(e.parentElement);
      })
      .map((e) => `${e.tagName.toLowerCase()}.${e.className} ${e.textContent?.slice(0, 30)}`)
      .slice(0, 3);
  });
  expect.soft(cut, name).toEqual([]);
}
