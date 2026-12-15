// Where the tests find PostgreSQL. The defaults match compose.yaml.
export const URL_ADMIN =
  process.env.TEST_DATABASE_ADMIN_URL ??
  "postgres://atelier:atelier@localhost:54329/atelier_mcp_test";

// The tests connect as the server does in production: with the read-only role.
export const URL_LECTURE =
  process.env.TEST_DATABASE_URL ??
  "postgres://atelier_mcp:atelier_mcp@localhost:54329/atelier_mcp_test";
