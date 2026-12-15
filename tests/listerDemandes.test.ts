import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connecter } from "./client.js";

describe("lister_demandes", () => {
  let connexion: Awaited<ReturnType<typeof connecter>>;
  beforeAll(async () => {
    connexion = await connecter();
  });
  afterAll(() => connexion.fermer());

  const appeler = (args: Record<string, unknown> = {}) =>
    connexion.client.callTool({ name: "lister_demandes", arguments: args });

  it("is declared read-only to the client", async () => {
    const { tools } = await connexion.client.listTools();
    const outil = tools.find((t) => t.name === "lister_demandes");
    expect(outil?.annotations?.readOnlyHint).toBe(true);
    expect(outil?.outputSchema).toBeDefined();
  });

  it("lists every request, newest first, an unread one included", async () => {
    const { structuredContent } = await appeler();
    expect(structuredContent).toMatchObject({ nombre: 4 });
    const { demandes } = structuredContent as { demandes: { issue: string; recue_le: string }[] };
    expect(demandes.map((d) => d.issue)).toEqual([
      "non_lue",
      "hors_sujet",
      "questions_au_client",
      "chiffrable",
    ]);
  });

  it("keeps only one outcome when asked", async () => {
    const { structuredContent } = await appeler({ issue: "questions_au_client" });
    expect(structuredContent).toMatchObject({
      nombre: 1,
      demandes: [{ famille: "mur", champs_manquants: ["surface", "ville"] }],
    });
  });

  it("finds the requests nobody has read yet", async () => {
    const { structuredContent } = await appeler({ issue: "non_lue" });
    expect(structuredContent).toMatchObject({
      nombre: 1,
      demandes: [{ id: "00000000-0000-4000-8000-000000000004" }],
    });
  });

  it("never carries the client's words, so a list cannot carry an injection", async () => {
    const { content } = await appeler();
    expect(JSON.stringify(content)).not.toMatch(/Ignore toutes|table basse sur mesure/);
  });

  it("refuses a limit above 50", async () => {
    const reponse = await appeler({ limite: 500 });
    expect(reponse.isError).toBe(true);
  });
});
