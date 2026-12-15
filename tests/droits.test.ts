import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { URL_LECTURE } from "./base.js";

// These tests talk to PostgreSQL directly, without the server's code: they
// prove the role is safe even if a tool were written carelessly.
describe("the atelier_mcp role", () => {
  const client = new pg.Client({ connectionString: URL_LECTURE });
  beforeAll(() => client.connect());
  afterAll(() => client.end());

  it("reads the tables the tools need", async () => {
    const { rows } = await client.query("SELECT count(*)::int AS n FROM appel_llm");
    expect(rows[0].n).toBe(6);
  });

  it("cannot write, even outside an explicit transaction", async () => {
    await expect(
      client.query("UPDATE devis SET total_hors_taxes_centimes = 0"),
    ).rejects.toThrow(/read-only transaction|permission denied/);
  });

  it("cannot write after switching the transaction to read-write", async () => {
    // default_transaction_read_only can be overridden by the session; the
    // missing grant is what still stops the write.
    await client.query("SET default_transaction_read_only = off");
    try {
      await expect(
        client.query("DELETE FROM facture"),
      ).rejects.toThrow(/permission denied/);
    } finally {
      await client.query("SET default_transaction_read_only = on");
    }
  });

  it("cannot read the client's e-mail", async () => {
    await expect(
      client.query("SELECT email_client FROM demande"),
    ).rejects.toThrow(/permission denied/);
  });

  it("cannot read the raw form fields", async () => {
    await expect(
      client.query("SELECT champs_formulaire FROM demande"),
    ).rejects.toThrow(/permission denied/);
  });

  it("cannot read SELECT * on demande, so a lazy query fails loudly", async () => {
    await expect(client.query("SELECT * FROM demande")).rejects.toThrow(/permission denied/);
  });
});
