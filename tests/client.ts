import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Lecture } from "../src/lecture.js";
import { creerServeur } from "../src/serveur.js";
import { URL_LECTURE } from "./base.js";

/**
 * A real MCP client talking to the server through the protocol, connected to
 * the test database with the read-only role: the tests go through the same
 * path as Claude Desktop or Claude Code, minus the process boundary.
 */
export async function connecter() {
  const lecture = Lecture.depuis(URL_LECTURE);
  const serveur = creerServeur(lecture);
  const client = new Client({ name: "tests", version: "0" });
  const [cote_client, cote_serveur] = InMemoryTransport.createLinkedPair();
  await Promise.all([serveur.connect(cote_serveur), client.connect(cote_client)]);
  return {
    client,
    fermer: async () => {
      await client.close();
      await lecture.fermer();
    },
  };
}
