#!/usr/bin/env node
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { Lecture } from "./lecture.js";
import { creerServeur } from "./serveur.js";

const url = process.env.ATELIER_MCP_DATABASE_URL;
if (url === undefined || url === "") {
  // stdout belongs to the MCP protocol: anything human goes to stderr.
  console.error("ATELIER_MCP_DATABASE_URL is not set (see README).");
  process.exit(1);
}

const lecture = Lecture.depuis(url);
const serveur = creerServeur(lecture);

const arreter = async () => {
  await serveur.close();
  await lecture.fermer();
  process.exit(0);
};
process.on("SIGINT", arreter);
process.on("SIGTERM", arreter);

await serveur.connect(new StdioServerTransport());
