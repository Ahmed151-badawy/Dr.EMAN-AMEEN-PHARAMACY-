import { expect, test } from "vitest";
import { matchPages } from "./pages";

test("nothing typed shows four quick links", () => {
  expect(matchPages("", "admin")).toEqual(["pos", "medicines", "dashboard", "customers"]);
});

test("pages are found in both languages", () => {
  expect(matchPages("SUPPLIERS", "admin")).toEqual(["suppliers"]);
  expect(matchPages("لوحة", "admin")).toEqual(["dashboard"]);
  expect(matchPages("6221234567890", "admin")).toEqual([]);
});

test("only pages the role may open are offered", () => {
  expect(matchPages("activity", "admin")).toEqual(["audit"]);
  expect(matchPages("activity", "cashier")).toEqual([]);
});
