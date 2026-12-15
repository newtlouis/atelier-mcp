import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connecter } from "./client.js";

const TABLE = "00000000-0000-4000-8000-000000000001";
const INJECTION = "00000000-0000-4000-8000-000000000003";
const NON_LUE = "00000000-0000-4000-8000-000000000004";

describe("lire_demande", () => {
  let connexion: Awaited<ReturnType<typeof connecter>>;
  beforeAll(async () => {
    connexion = await connecter();
  });
  afterAll(() => connexion.fermer());

  const lire = (id: string) =>
    connexion.client.callTool({ name: "lire_demande", arguments: { id } });

  it("gives the reading and the quote of a request", async () => {
    const { structuredContent } = await lire(TABLE);
    expect(structuredContent).toMatchObject({
      formulaire: "devis",
      lecture: {
        issue: "chiffrable",
        famille: "table",
        longueur_mm: 1600,
        largeur_mm: 800,
        hauteur_mm: 350,
        hauteur_standard: true,
        ville_livraison: "Lyon",
      },
      devis: [{ etat: "facture", version: 2, total_hors_taxes: { centimes: 189600, texte: "1 896,00 €" } }],
    });
  });

  it("wraps the client's words as untrusted", async () => {
    const { structuredContent } = await lire(TABLE);
    expect(structuredContent).toMatchObject({
      texte_client: { contenu: expect.stringMatching(/^<texte_client [^>]*trusted="no">\nBonjour/) },
    });
  });

  it("neutralises an injection that tries to close the tag", async () => {
    const { content } = await lire(INJECTION);
    const texte = JSON.stringify(content);
    expect(texte).not.toContain("<system>");
    expect(texte.match(/<\/texte_client>/g)).toHaveLength(1);
  });

  it("never returns an e-mail address", async () => {
    for (const id of [TABLE, INJECTION]) {
      const { content } = await lire(id);
      expect(JSON.stringify(content)).not.toMatch(/@example\.com/);
    }
  });

  it("says plainly when atelier has not read the request yet", async () => {
    const { structuredContent } = await lire(NON_LUE);
    expect(structuredContent).toMatchObject({ lecture: null, devis: [] });
  });

  it("answers an unknown id with an error the model can act on", async () => {
    const reponse = await lire("99999999-0000-4000-8000-000000000000");
    expect(reponse.isError).toBe(true);
    expect(JSON.stringify(reponse.content)).toMatch(/lister_demandes/);
  });

  it("refuses an id that is not a UUID before reaching the database", async () => {
    const reponse = await lire("1 OR 1=1");
    expect(reponse.isError).toBe(true);
  });
});
