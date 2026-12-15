import { describe, expect, it } from "vitest";
import { dollars } from "../src/dollars.js";

describe("dollars", () => {
  it.each([
    [0n, "$0.000000"],
    [9_000_000n, "$0.009000"],
    [499n, "$0.000000"],
    [500n, "$0.000001"],
    [12_345_678_901n, "$12.345679"],
    [9_223_372_036_854_775_807n, "$9223372036.854776"],
  ])("writes %s nano-dollars as %s", (nano, texte) => {
    expect(dollars(nano)).toBe(texte);
  });

  it("refuses a negative cost", () => {
    expect(() => dollars(-1n)).toThrow(RangeError);
  });
});
