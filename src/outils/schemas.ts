import { z } from "zod";

// Output schemas shared by several tools.

export const schemaMontant = z.object({
  centimes: z.number().int(),
  texte: z.string().describe("Ready to quote as is."),
});

export const schemaTexteClient = z.object({
  avertissement: z.string(),
  contenu: z.string(),
  tronque: z.boolean(),
});
