#!/bin/sh
set -e

# Test PostgreSQL connection
pg_isready -U "${DB_USER:-blazt}" -d "${DB_DATABASE:-blazt}"

# Test jika extensions tersedia
psql -U "${DB_USER:-blazt}" -d "${DB_DATABASE:-blazt}" -c "SELECT version();" > /dev/null

echo "PostgreSQL is healthy"
