import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { connecter } from "./client.js";

describe("the server", () => {
  let connexion: Awaited<ReturnType<typeof connecter>>;
  beforeAll(async () => {
    connexion = await connecter();
  });
  afterAll(() => connexion.fermer());

  it("introduces itself and tells the model how to treat amounts", () => {
    expect(connexion.client.getServerVersion()?.name).toBe("atelier-mcp");
    expect(connexion.client.getInstructions()).toMatch(/never recompute/);
  });

  // The rule a new tool must not break. A tool that writes, sends or calls
  // out would turn an injected message into an action: it needs a decision
  // written in the README first, and this test changed on purpose.
  it("exposes only read-only tools that do not reach outside atelier", async () => {
    const { tools } = await connexion.client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual([
      "cout_des_appels",
      "lire_demande",
      "lire_devis",
      "lister_demandes",
    ]);
    for (const outil of tools) {
      expect(outil.annotations, outil.name).toMatchObject({
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false,
      });
      expect(outil.outputSchema, outil.name).toBeDefined();
    }
  });
});
