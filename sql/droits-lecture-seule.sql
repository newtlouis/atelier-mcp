-- Rights of the atelier_mcp role. Run once against atelier's database, after
--   CREATE ROLE atelier_mcp LOGIN PASSWORD '...';
--
-- This file is the first line of defence, and the one that does not depend on
-- the server's code being right: whatever SQL the server sends, PostgreSQL
-- refuses any write and any column that is not listed here.

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM atelier_mcp;
GRANT USAGE ON SCHEMA public TO atelier_mcp;

-- Column-level grant: the client's e-mail and the raw form fields (which hold
-- the name and phone number) are not readable at all. A tool cannot leak a
-- column it cannot select.
GRANT SELECT (id, texte_client, recue_le, formulaire) ON demande TO atelier_mcp;

GRANT SELECT ON lecture_de_demande, devis, ligne_devis, facture, appel_llm TO atelier_mcp;

-- Belt and braces: every transaction opened by this role is read-only, and no
-- query can hold the database for long.
ALTER ROLE atelier_mcp SET default_transaction_read_only = on;
ALTER ROLE atelier_mcp SET statement_timeout = '5s';
ALTER ROLE atelier_mcp CONNECTION LIMIT 3;
