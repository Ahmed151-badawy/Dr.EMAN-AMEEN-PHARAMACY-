import { expect, test } from "vitest";
import { toArabic } from "./arabicMessages";

test("known messages keep their figures", () => {
  expect(toArabic("Insufficient stock for 'Panadol': requested 2 Box (60 base units), only 12 base units available. 5 expired base units cannot be sold and must be written off")).toBe("الكمية غير كافية من «Panadol»: المتاح 12 وحدة فقط.");
  expect(toArabic("Credit limit exceeded: current debt (50.00) + new sale (70.00) exceeds credit limit (100.00)")).toBe("تجاوز حد الآجل: المديونية الحالية 50.00 والحد المسموح 100.00.");
});

test("unknown messages are left alone", () => expect(toArabic("Something else")).toBe("Something else"));
