import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Lecture } from "../lecture.js";
import { montant } from "../montant.js";
import { echec, LECTURE_SEULE, resultat } from "./commun.js";
import { schemaMontant } from "./schemas.js";

// atelier's EtatDevis enum.
const ETATS = ["brouillon", "envoye", "accepte", "refuse", "facture"] as const;

interface LigneDevis {
  id: string;
  demande_id: string;
  etat: (typeof ETATS)[number];
  version: number;
  cree_le: string;
  envoye_le: string | null;
  total_hors_taxes_centimes: number;
  tva_centimes: number;
  taux_tva_centiemes: number;
  mention_franchise_tva: string | null;
}

export function enregistrerLireDevis(serveur: McpServer, lecture: Lecture): void {
  serveur.registerTool(
    "lire_devis",
    {
      title: "Read one quote",
      description:
        "Reads one quote (devis): its state, its lines, its totals and the invoice number " +
        "if it was invoiced. Every amount was computed by atelier: quote the 'texte' fields " +
        "as they are and never add, convert or round them yourself.",
      inputSchema: { id: z.uuid().describe("A quote id, as given by lire_demande.") },
      outputSchema: {
        id: z.uuid(),
        demande_id: z.uuid(),
        etat: z.enum(ETATS),
        version: z.number().int(),
        cree_le: z.string(),
        envoye_le: z.string().nullable(),
        lignes: z.array(z.object({ libelle: z.string(), montant: schemaMontant })),
        total_hors_taxes: schemaMontant,
        tva: schemaMontant,
        total_ttc: schemaMontant,
        taux_tva_pourcent: z.string().describe("For example '20,00'. '0,00' under VAT exemption."),
        mention_franchise_tva: z.string().nullable(),
        facture: z.object({ numero: z.string(), emise_le: z.string() }).nullable(),
      },
      annotations: LECTURE_SEULE,
    },
    async ({ id }) => {
      const trouve = await lecture.lire(async (requete) => {
        const [devis] = await requete<LigneDevis>(
          `SELECT id, demande_id, etat, version, cree_le, envoye_le, total_hors_taxes_centimes,
                  tva_centimes, taux_tva_centiemes, mention_franchise_tva
             FROM devis WHERE id = $1`,
          [id],
        );
        if (devis === undefined) {
          return null;
        }
        const lignes = await requete<{ libelle: string; montant_centimes: number }>(
          "SELECT libelle, montant_centimes FROM ligne_devis WHERE devis_id = $1 ORDER BY id",
          [id],
        );
        const [facture] = await requete<{ numero: string; emise_le: string }>(
          "SELECT numero, emise_le FROM facture WHERE devis_id = $1 ORDER BY emise_le LIMIT 1",
          [id],
        );
        return { devis, lignes, facture: facture ?? null };
      });

      if (trouve === null) {
        return echec(`No quote has the id ${id}. Quote ids are listed by lire_demande.`);
      }
      const { devis, lignes, facture } = trouve;
      const taux = devis.taux_tva_centiemes;
      return resultat({
        id: devis.id,
        demande_id: devis.demande_id,
        etat: devis.etat,
        version: devis.version,
        cree_le: devis.cree_le,
        envoye_le: devis.envoye_le,
        lignes: lignes.map((l) => ({ libelle: l.libelle, montant: montant(l.montant_centimes) })),
        total_hors_taxes: montant(devis.total_hors_taxes_centimes),
        tva: montant(devis.tva_centimes),
        // An integer sum, done here so that the model never has to.
        total_ttc: montant(devis.total_hors_taxes_centimes + devis.tva_centimes),
        taux_tva_pourcent: `${Math.trunc(taux / 100)},${(taux % 100).toString().padStart(2, "0")}`,
        mention_franchise_tva: devis.mention_franchise_tva,
        facture,
      });
    },
  );
}
