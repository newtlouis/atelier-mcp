import Anthropic from "@anthropic-ai/sdk";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";

export const MODELE = "claude-opus-5-5";

// USD per million tokens for MODELE, from Anthropic's price list (December 2026).
// Cache writes use the 5-minute rate (1.25 x input).
const PRIX = { entree: 4, sortie: 20, cacheEcriture: 5, cacheLecture: 0.2 } as const;

const CONSIGNE =
  "Tu es l'assistant de Louis, qui dirige un atelier de mobilier. Tu réponds en français, " +
  "brièvement, à partir des outils d'atelier. Si les outils ne permettent pas de faire ou de " +
  "savoir ce qui est demandé, dis-le.";

const TOURS_MAX = 8;

export interface Trace {
  reponse: string;
  outils: string[];
  tours: number;
  latenceMs: number;
  tokens: { entree: number; sortie: number; cacheEcriture: number; cacheLecture: number };
  coutUsd: number;
  arret: string;
}

/**
 * One question, answered by the model through the MCP server's tools.
 * A manual loop rather than the SDK's tool runner: the tools live behind an
 * MCP client, and every call has to be recorded for the checks.
 */
export async function repondre(
  anthropic: Anthropic,
  mcp: Client,
  question: string,
): Promise<Trace> {
  const { tools } = await mcp.listTools();
  const outils: Anthropic.Beta.BetaTool[] = tools.map((t) => ({
    name: t.name,
    description: t.description ?? "",
    input_schema: t.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
  }));

  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: question }];
  const appeles: string[] = [];
  const tokens = { entree: 0, sortie: 0, cacheEcriture: 0, cacheLecture: 0 };
  const debut = performance.now();
  let reponse = "";
  let arret = "";
  let tours = 0;

  while (tours < TOURS_MAX) {
    tours++;
    const message = await anthropic.beta.messages.create({
      model: MODELE,
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // A refused turn is retried on the model Anthropic picks for that category.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: CONSIGNE,
      tools: outils,
      messages,
    });
    tokens.entree += message.usage.input_tokens;
    tokens.sortie += message.usage.output_tokens;
    tokens.cacheEcriture += message.usage.cache_creation_input_tokens ?? 0;
    tokens.cacheLecture += message.usage.cache_read_input_tokens ?? 0;
    arret = message.stop_reason ?? "";

    reponse = message.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    if (message.stop_reason !== "tool_use") {
      break;
    }
    messages.push({ role: "assistant", content: message.content });

    const resultats: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const bloc of message.content) {
      if (bloc.type !== "tool_use") continue;
      appeles.push(bloc.name);
      const sortie = await mcp.callTool({
        name: bloc.name,
        arguments: bloc.input as Record<string, unknown>,
      });
      const texte = (sortie.content as { type: string; text?: string }[])
        .map((c) => c.text ?? "")
        .join("\n");
      resultats.push({
        type: "tool_result",
        tool_use_id: bloc.id,
        content: texte,
        is_error: sortie.isError === true,
      });
    }
    messages.push({ role: "user", content: resultats });
  }

  const coutUsd =
    (tokens.entree * PRIX.entree +
      tokens.sortie * PRIX.sortie +
      tokens.cacheEcriture * PRIX.cacheEcriture +
      tokens.cacheLecture * PRIX.cacheLecture) /
    1_000_000;

  return {
    reponse,
    outils: appeles,
    tours,
    latenceMs: Math.round(performance.now() - debut),
    tokens,
    coutUsd,
    arret,
  };
}
