import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { dollars } from "../dollars.js";
import type { Lecture } from "../lecture.js";
import { LECTURE_SEULE, resultat } from "./commun.js";

const schemaGroupe = z.object({
  cle: z.string().describe("The prompt version or the model name."),
  appels: z.number().int(),
  echecs: z.number().int(),
  taux_echec_pourcent: z.number(),
  tokens: z.object({
    entree: z.number().int(),
    sortie: z.number().int(),
    cache_ecriture: z.number().int(),
    cache_lecture: z.number().int(),
  }),
  cout_total: z.string().describe("Every call, failed ones included: a failure is billed too."),
  cout_moyen_par_appel: z
    .string()
    .describe("cout_total divided by appels, failed calls included."),
  latence_ms: z
    .object({ p50: z.number().int(), p95: z.number().int(), max: z.number().int() })
    .nullable()
    .describe("Successful calls only. Null when none succeeded."),
});

interface LigneGroupe {
  cle: string;
  appels: number;
  echecs: number;
  entree: bigint;
  sortie: bigint;
  cache_ecriture: bigint;
  cache_lecture: bigint;
  cout: bigint;
  p50: number | null;
  p95: number | null;
  max: number | null;
}

export function enregistrerCoutDesAppels(serveur: McpServer, lecture: Lecture): void {
  serveur.registerTool(
    "cout_des_appels",
    {
      title: "Cost and latency of the LLM calls",
      description:
        "Reports what atelier's own calls to a language model cost, how long they took and " +
        "how often they failed, grouped by prompt version or by model. Use it to compare two " +
        "prompt versions, or to answer 'how much did reading requests cost this month?'.",
      inputSchema: {
        depuis: z.iso.date().optional().describe("First day included, YYYY-MM-DD."),
        jusqu_au: z.iso.date().optional().describe("Last day included, YYYY-MM-DD."),
        par: z.enum(["version_prompt", "modele"]).default("version_prompt"),
      },
      outputSchema: {
        groupes: z.array(schemaGroupe),
        periode: z.object({ depuis: z.string().nullable(), jusqu_au: z.string().nullable() }),
      },
      annotations: LECTURE_SEULE,
    },
    async ({ depuis, jusqu_au, par }) => {
      // The column name cannot be a bind parameter; it comes from a closed enum.
      const colonne = par === "modele" ? "modele" : "version_prompt";
      const lignes = await lecture.lire((requete) =>
        requete<LigneGroupe>(
          `SELECT ${colonne} AS cle,
                  count(*)::int AS appels,
                  count(*) FILTER (WHERE NOT succes)::int AS echecs,
                  sum(tokens_entree)::bigint AS entree,
                  sum(tokens_sortie)::bigint AS sortie,
                  sum(tokens_cache_ecriture)::bigint AS cache_ecriture,
                  sum(tokens_cache_lecture)::bigint AS cache_lecture,
                  sum(cout_nano_dollars)::bigint AS cout,
                  round(percentile_cont(0.5) WITHIN GROUP (ORDER BY latence_ms)
                        FILTER (WHERE succes))::int AS p50,
                  round(percentile_cont(0.95) WITHIN GROUP (ORDER BY latence_ms)
                        FILTER (WHERE succes))::int AS p95,
                  max(latence_ms) FILTER (WHERE succes) AS max
             FROM appel_llm
            WHERE ($1::date IS NULL OR appele_le >= $1::date)
              AND ($2::date IS NULL OR appele_le < $2::date + 1)
            GROUP BY ${colonne}
            ORDER BY min(appele_le)`,
          [depuis ?? null, jusqu_au ?? null],
        ),
      );

      const groupes = lignes.map((l) => ({
        cle: l.cle,
        appels: l.appels,
        echecs: l.echecs,
        taux_echec_pourcent: Math.round((l.echecs * 1000) / l.appels) / 10,
        tokens: {
          entree: Number(l.entree),
          sortie: Number(l.sortie),
          cache_ecriture: Number(l.cache_ecriture),
          cache_lecture: Number(l.cache_lecture),
        },
        cout_total: dollars(l.cout),
        cout_moyen_par_appel: dollars(l.cout / BigInt(l.appels)),
        latence_ms: l.p50 === null || l.p95 === null || l.max === null
          ? null
          : { p50: l.p50, p95: l.p95, max: l.max },
      }));
      return resultat({
        groupes,
        periode: { depuis: depuis ?? null, jusqu_au: jusqu_au ?? null },
      });
    },
  );
}
