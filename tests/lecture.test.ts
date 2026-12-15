import { afterAll, describe, expect, it } from "vitest";
import { Lecture } from "../src/lecture.js";
import { URL_ADMIN } from "./base.js";

// Connected as the admin on purpose: this is the case where the role's rights
// do not help, and the read-only transaction is the only thing left.
describe("Lecture", () => {
  const lecture = Lecture.depuis(URL_ADMIN);
  afterAll(() => lecture.fermer());

  it("refuses a write even with a user that is allowed to write", async () => {
    await expect(
      lecture.lire((requete) => requete("UPDATE devis SET version = 99")),
    ).rejects.toThrow(/read-only transaction/);
  });

  it("returns a timestamp as written, without a time zone", async () => {
    const [ligne] = await lecture.lire((requete) =>
      requete<{ recue_le: string }>("SELECT recue_le FROM demande ORDER BY recue_le LIMIT 1"),
    );
    expect(ligne?.recue_le).toBe("2026-11-20 09:12:00");
  });

  it("returns a bigint as a BigInt", async () => {
    const [ligne] = await lecture.lire((requete) =>
      requete<{ total: bigint }>("SELECT sum(cout_nano_dollars)::bigint AS total FROM appel_llm"),
    );
    expect(ligne?.total).toBe(33_000_000n);
  });

  it("frees the connection after a failed query", async () => {
    for (let i = 0; i < 3; i++) {
      await expect(lecture.lire((requete) => requete("SELECT nope"))).rejects.toThrow();
    }
    const lignes = await lecture.lire((requete) => requete("SELECT 1 AS un"));
    expect(lignes).toEqual([{ un: 1 }]);
  });
});
