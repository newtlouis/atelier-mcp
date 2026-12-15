import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/** Every tool of this server reads and nothing else. Said once, here. */
export const LECTURE_SEULE = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
} as const;

/**
 * A tool's answer in both forms: structured for the clients that validate
 * it against the output schema, and as JSON text for those that do not.
 */
export function resultat<T extends Record<string, unknown>>(structure: T): CallToolResult {
  return {
    structuredContent: structure,
    content: [{ type: "text", text: JSON.stringify(structure, null, 2) }],
  };
}

/** An expected failure (unknown id...), told to the model in plain words. */
export function echec(message: string): CallToolResult {
  return { isError: true, content: [{ type: "text", text: message }] };
}
