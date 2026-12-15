import { describe, expect, it } from "vitest";
import { montant } from "../src/montant.js";

describe("montant", () => {
  it.each([
    [0, "0,00 €"],
    [5, "0,05 €"],
    [9600, "96,00 €"],
    [189600, "1 896,00 €"],
    [123456789, "1 234 567,89 €"],
    [-9600, "-96,00 €"],
  ])("writes %i cents as %s", (centimes, texte) => {
    expect(montant(centimes)).toEqual({ centimes, texte });
  });

  it("refuses a fraction of a cent", () => {
    expect(() => montant(10.5)).toThrow(RangeError);
  });
});
