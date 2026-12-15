# atelier-mcp: working rules

Read-only MCP server over atelier's database. `README.md` says what and why.

## The rule that matters

**Every tool reads. None writes, sends or calls out.** An injected client message can
only do harm through a tool that acts. `tests/serveur.test.ts` pins the list of tools
and their read-only annotations: if you need to change it, stop and ask Louis first,
and write the decision in the README.

Also:

- client text reaches the model only through `texteClient()`, never raw;
- amounts leave the server as integer cents plus text from `montant()`; costs stay in
  `BigInt` until `dollars()`; no float anywhere on the way;
- never select `email_client` or `champs_formulaire`: the role cannot, and a query
  that tries fails loudly. Do not widen `sql/droits-lecture-seule.sql` to make it pass.

## Commits

One commit, one subject, revertable on its own. Code and its tests in the same commit.
Installing a tool, wiring configuration and adding a feature are separate commits.
Subject in English, imperative; the body says **why**, the diff already says what.

## Naming

Business vocabulary in French (`demande`, `devis`, `montant`), technical skeleton in
English. Prose (README, comments) in English, simple, without long dashes.

## Commands

```bash
npm run db && npm test   # PostgreSQL in Docker, then the suite
npm run typecheck
npm run eval             # billed: only when asked
```
