#!/usr/bin/env node
// Starts the built server the way Claude Code does, as a child process over
// stdio, and asks it one real question. Plain JavaScript on purpose: it runs
// with dist/ and the production dependencies only, which is what a user
// installs. The test suite cannot prove that: it imports the TypeScript
// sources and runs with every development dependency present.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const url = process.env.ATELIER_MCP_DATABASE_URL;
if (url === undefined || url === "") {
  console.error("ATELIER_MCP_DATABASE_URL is not set.");
  process.exit(1);
}

const attendus = ["cout_des_appels", "lire_demande", "lire_devis", "lister_demandes"];

const client = new Client({ name: "demarrer-dist", version: "0" });
await client.connect(
  new StdioClientTransport({
    command: process.execPath,
    args: ["dist/index.js"],
    // Only what the server needs: the same environment a host would pass.
    env: { ATELIER_MCP_DATABASE_URL: url, PATH: process.env.PATH ?? "" },
  }),
);

try {
  const { tools } = await client.listTools();
  const noms = tools.map((t) => t.name).sort();
  if (noms.join() !== attendus.join()) {
    throw new Error(`expected tools ${attendus.join(", ")}, got ${noms.join(", ")}`);
  }

  // One call that reaches PostgreSQL with the read-only role.
  const reponse = await client.callTool({ name: "lister_demandes", arguments: {} });
  if (reponse.isError) {
    throw new Error(`lister_demandes failed: ${JSON.stringify(reponse.content)}`);
  }
  const nombre = reponse.structuredContent?.nombre;
  if (typeof nombre !== "number") {
    throw new Error("lister_demandes returned no count");
  }

  console.log(`dist/ starts: ${noms.length} tools, lister_demandes returned ${nombre} requests.`);
} finally {
  await client.close();
}
