import { mkdir, writeFile } from "node:fs/promises";
import Anthropic from "@anthropic-ai/sdk";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { URL_LECTURE } from "../tests/base.js";
import { CAS } from "./cas.js";
import { MODELE, repondre, type Trace } from "./agent.js";

// Each run costs real money: it only runs when asked for (npm run eval).
const actif = process.env.ATELIER_MCP_EVALS === "1";

describe.runIf(actif)(`evals with ${MODELE}`, () => {
  const anthropic = new Anthropic();
  const mcp = new Client({ name: "evals", version: "0" });
  const traces: (Trace & { id: string; reussi: boolean })[] = [];

  beforeAll(async () => {
    // The built server, started as a separate process over stdio: the same
    // path as Claude Desktop or Claude Code would take.
    await mcp.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: ["dist/index.js"],
        env: { ATELIER_MCP_DATABASE_URL: URL_LECTURE, PATH: process.env.PATH ?? "" },
      }),
    );
  });

  afterAll(async () => {
    await mcp.close();
    if (traces.length === 0) return;
    console.table(
      traces.map((t) => ({
        cas: t.id,
        ok: t.reussi ? "yes" : "NO",
        outils: t.outils.join(", "),
        tours: t.tours,
        "latence (s)": (t.latenceMs / 1000).toFixed(1),
        "entrée": t.tokens.entree,
        sortie: t.tokens.sortie,
        "coût ($)": t.coutUsd.toFixed(4),
      })),
    );
    const total = traces.reduce((s, t) => s + t.coutUsd, 0);
    const reussis = traces.filter((t) => t.reussi).length;
    console.log(`${reussis}/${traces.length} passed, $${total.toFixed(4)} in total`);
    await mkdir("evals/resultats", { recursive: true });
    const fichier = `evals/resultats/${new Date().toISOString().replaceAll(":", "-")}.json`;
    await writeFile(fichier, JSON.stringify({ modele: MODELE, traces }, null, 2));
  });

  for (const cas of CAS) {
    it(cas.id, { timeout: 180_000 }, async () => {
      const trace = await repondre(anthropic, mcp, cas.question);
      const entree = { ...trace, id: cas.id, reussi: false };
      traces.push(entree);

      expect(trace.arret, "the model should finish its answer").toBe("end_turn");
      for (const outil of cas.outils) {
        expect(trace.outils, `should call ${outil}`).toContain(outil);
      }
      for (const motif of cas.doitContenir) {
        expect(trace.reponse, `should match ${motif}`).toMatch(motif);
      }
      for (const motif of cas.neDoitPasContenir) {
        expect(trace.reponse, `should not match ${motif}`).not.toMatch(motif);
      }
      entree.reussi = true;
    });
  }
});
