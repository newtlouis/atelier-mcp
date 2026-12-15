import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Lecture } from "../lecture.js";
import { LECTURE_SEULE, resultat } from "./commun.js";

// atelier's IssueDeLecture enum, plus the state of a request nobody read yet.
export const ISSUES = [
  "chiffrable",
  "en_attente_de_distance",
  "questions_au_client",
  "commande_catalogue",
  "hors_sujet",
  "irrealisable",
  "non_lue",
] as const;

const resume = z.object({
  id: z.uuid(),
  recue_le: z.string().describe("Local time in France, YYYY-MM-DD HH:MM:SS."),
  formulaire: z.string().nullable().describe("The site form it came from."),
  issue: z.enum(ISSUES),
  nature: z.string().nullable(),
  famille: z.string().nullable().describe("table, mur or piece."),
  champs_manquants: z.array(z.string()).describe("What the client still has to tell."),
});

interface Ligne {
  id: string;
  recue_le: string;
  formulaire: string | null;
  issue: (typeof ISSUES)[number] | null;
  nature: string | null;
  famille: string | null;
  champs_manquants: string[] | null;
}

export function enregistrerListerDemandes(serveur: McpServer, lecture: Lecture): void {
  serveur.registerTool(
    "lister_demandes",
    {
      title: "List quote requests",
      description:
        "Lists the quote requests received from the website, newest first, with what atelier " +
        "decided to do with each one (issue). Use it to answer 'what is waiting for me?'. " +
        "The client's own words are not included: call lire_demande for one request.",
      inputSchema: {
        issue: z.enum(ISSUES).optional().describe("Keep only the requests with this outcome."),
        limite: z.number().int().min(1).max(50).default(20),
      },
      outputSchema: { demandes: z.array(resume), nombre: z.number().int() },
      annotations: LECTURE_SEULE,
    },
    async ({ issue, limite }) => {
      const lignes = await lecture.lire((requete) =>
        requete<Ligne>(
          `SELECT d.id, d.recue_le, d.formulaire, l.issue, l.nature, l.famille, l.champs_manquants
             FROM demande d
             LEFT JOIN lecture_de_demande l ON l.demande_id = d.id
            WHERE $1::text IS NULL
               OR ($1 = 'non_lue' AND l.id IS NULL)
               OR l.issue = $1
            ORDER BY d.recue_le DESC
            LIMIT $2`,
          [issue ?? null, limite],
        ),
      );
      const demandes = lignes.map((ligne) => ({
        ...ligne,
        issue: ligne.issue ?? "non_lue",
        champs_manquants: ligne.champs_manquants ?? [],
      }));
      return resultat({ demandes, nombre: demandes.length });
    },
  );
}
