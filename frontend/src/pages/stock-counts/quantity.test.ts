import { expect, test } from "vitest";
import { toBaseUnits } from "./quantity";
import type { PackageUnit } from "./types";

const units = [{ id: "t", conversion_factor: 1 }, { id: "b", conversion_factor: "30.0000" }] as unknown as PackageUnit[];

test.each([
  [{ b: "2", t: "5" }, 65],
  [{ b: "2" }, 60],
  [{ t: "0" }, 0],
  [{}, null],
  [{ b: " " }, null],
  [{ b: "1.5" }, null],
  [{ b: "-1" }, null],
])("%j", (typed, expected) => {
  expect(toBaseUnits(typed as Record<string, string>, units)).toBe(expected);
});
