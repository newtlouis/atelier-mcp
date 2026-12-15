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
});
