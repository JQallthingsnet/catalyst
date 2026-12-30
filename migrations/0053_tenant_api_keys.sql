-- Reseller website / partner API keys. Plaintext is shown once; only the hash is stored.
CREATE TABLE IF NOT EXISTS tenant_api_keys (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  name TEXT NOT NULL,
  key_prefix TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS tenant_api_keys_tenant
  ON tenant_api_keys (tenant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS tenant_api_keys_hash
  ON tenant_api_keys (key_hash);

INSERT INTO portal_schema_meta (id, version) VALUES (1, 53)
ON CONFLICT(id) DO UPDATE SET version = excluded.version;
