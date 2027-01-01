import { describe, expect, it } from "vitest";
import { validPassword, validUsername } from "./rules";

describe("account limits", () => {
  it("accepts usernames of 3 to 50 characters", () => {
    expect([2, 3, 50, 51].map((n) => validUsername("a".repeat(n)))).toEqual([false, true, true, false]);
  });
  it("accepts passwords of 8 to 72 characters", () => {
    expect([7, 8, 72, 73].map((n) => validPassword("a".repeat(n)))).toEqual([false, true, true, false]);
  });
});
