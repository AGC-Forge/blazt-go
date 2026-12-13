-- docker-entrypoint runs this script against POSTGRES_DB. Preserve that name
-- before switching to postgres, where pg_cron is installed by default.
SELECT current_database() AS app_database \gset

\connect postgres

CREATE EXTENSION IF NOT EXISTS "pg_cron";

\connect :app_database

CREATE EXTENSION IF NOT EXISTS "pg_trgm";   -- trigram indexes for host/target search
CREATE EXTENSION IF NOT EXISTS "btree_gin"; -- gin index support
CREATE EXTENSION IF NOT EXISTS "citext";    -- case-insensitive text

CREATE EXTENSION IF NOT EXISTS "btree_gist";
CREATE EXTENSION IF NOT EXISTS "vector";

SET timezone = 'UTC';
