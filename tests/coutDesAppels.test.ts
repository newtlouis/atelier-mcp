import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connecter } from "./client.js";

describe("cout_des_appels", () => {
  let connexion: Awaited<ReturnType<typeof connecter>>;
  beforeAll(async () => {
    connexion = await connecter();
  });
  afterAll(() => connexion.fermer());

  const appeler = (args: Record<string, unknown> = {}) =>
    connexion.client.callTool({ name: "cout_des_appels", arguments: args });

  it("compares the two prompt versions", async () => {
    const { structuredContent } = await appeler();
    expect(structuredContent).toMatchObject({
      groupes: [
        {
          cle: "v2",
          appels: 2,
          echecs: 0,
          cout_total: "$0.015000",
          cout_moyen_par_appel: "$0.007500",
          tokens: { entree: 2450, sortie: 610, cache_ecriture: 900, cache_lecture: 900 },
          latence_ms: { p50: 2000, p95: 2090, max: 2100 },
        },
        {
          cle: "v3",
          appels: 4,
          echecs: 1,
          taux_echec_pourcent: 25,
          cout_total: "$0.018000",
          cout_moyen_par_appel: "$0.004500",
          // The 30-second timeout is a failure: it is counted, not averaged in.
          latence_ms: { p50: 1600, p95: 1690, max: 1700 },
        },
      ],
    });
  });

  it("groups by model", async () => {
    const { structuredContent } = await appeler({ par: "modele" });
    expect(structuredContent).toMatchObject({
      groupes: [{ cle: "claude-sonnet-4-5", appels: 6, cout_total: "$0.033000" }],
    });
  });

  it("includes the last day of the period", async () => {
    const { structuredContent } = await appeler({ depuis: "2026-11-20", jusqu_au: "2026-11-25" });
    expect(structuredContent).toMatchObject({
      groupes: [{ cle: "v3", appels: 3, echecs: 1 }],
      periode: { depuis: "2026-11-20", jusqu_au: "2026-11-25" },
    });
  });

  it("returns no group for an empty period", async () => {
    const { structuredContent } = await appeler({ depuis: "2027-01-01" });
    expect(structuredContent).toMatchObject({ groupes: [] });
  });

  it("refuses a date that is not a date", async () => {
    const reponse = await appeler({ depuis: "last month" });
    expect(reponse.isError).toBe(true);
  });
});
