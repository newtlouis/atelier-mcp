import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connecter } from "./client.js";

const DEVIS = "20000000-0000-4000-8000-000000000001";

describe("lire_devis", () => {
  let connexion: Awaited<ReturnType<typeof connecter>>;
  beforeAll(async () => {
    connexion = await connecter();
  });
  afterAll(() => connexion.fermer());

  const lire = (id: string) =>
    connexion.client.callTool({ name: "lire_devis", arguments: { id } });

  it("gives the lines and totals exactly as atelier computed them", async () => {
    const { structuredContent } = await lire(DEVIS);
    expect(structuredContent).toMatchObject({
      etat: "facture",
      lignes: [
        { libelle: "Table basse effet roche, 160 × 80 cm", montant: { centimes: 180000, texte: "1 800,00 €" } },
        { libelle: "Livraison à Lyon (120 km)", montant: { centimes: 9600, texte: "96,00 €" } },
      ],
      total_hors_taxes: { texte: "1 896,00 €" },
      tva: { centimes: 0 },
      total_ttc: { texte: "1 896,00 €" },
      taux_tva_pourcent: "0,00",
      mention_franchise_tva: "TVA non applicable, art. 293 B du CGI",
    });
  });

  it("gives the invoice number of an invoiced quote", async () => {
    const { structuredContent } = await lire(DEVIS);
    expect(structuredContent).toMatchObject({
      facture: { numero: "F-2026-0001", emise_le: "2026-12-02 08:00:00" },
    });
  });

  it("answers an unknown id with an error", async () => {
    const reponse = await lire("99999999-0000-4000-8000-000000000000");
    expect(reponse.isError).toBe(true);
  });
});
