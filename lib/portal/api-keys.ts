import { getDB } from "@/lib/env";
import { newId } from "@/lib/portal/ids";
import { writeAudit } from "@/lib/portal/repo";
import { loadTenant } from "@/lib/portal/tenant";

export type TenantApiKey = {
  id: string;
  tenantId: string;
  name: string;
  keyPrefix: string;
  createdBy: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

export type CreatedTenantApiKey = TenantApiKey & { secret: string };

const MAX_KEYS_PER_TENANT = 10;
const KEY_BYTES = 32;

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function hashApiKey(secret: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hashesEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function mapKey(row: {
  id: string;
  tenant_id: string;
  name: string;
  key_prefix: string;
  created_by: string;
  created_at: string;
  last_used_at: string | null;
  revoked_at: string | null;
}): TenantApiKey {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    name: row.name,
    keyPrefix: row.key_prefix,
    createdBy: row.created_by,
    createdAt: row.created_at,
    lastUsedAt: row.last_used_at,
    revokedAt: row.revoked_at,
  };
}

export async function listTenantApiKeys(tenantId: string): Promise<TenantApiKey[]> {
  const rows = await getDB()
    .prepare(
      `SELECT id, tenant_id, name, key_prefix, created_by, created_at, last_used_at, revoked_at
       FROM tenant_api_keys
       WHERE tenant_id = ?
       ORDER BY created_at DESC`,
    )
    .bind(tenantId)
    .all<Parameters<typeof mapKey>[0]>();
  return (rows.results ?? []).map(mapKey);
}

export async function createTenantApiKey(
  tenantId: string,
  actorEmail: string,
  name: string,
): Promise<CreatedTenantApiKey> {
  const tenant = await loadTenant(tenantId);
  if (!tenant) throw new Error("Organisation not found.");
  if (!tenant.active) throw new Error("Organisation is deactivated.");

  const trimmed = name.trim();
  if (trimmed.length < 2) throw new Error("Enter a name for this API key.");
  if (trimmed.length > 60) throw new Error("API key name is too long.");

  const active = await getDB()
    .prepare(
      `SELECT COUNT(*) AS c FROM tenant_api_keys WHERE tenant_id = ? AND revoked_at IS NULL`,
    )
    .bind(tenantId)
    .first<{ c: number }>();
  if ((active?.c ?? 0) >= MAX_KEYS_PER_TENANT) {
    throw new Error(`This organisation already has ${MAX_KEYS_PER_TENANT} active API keys.`);
  }

  const bytes = new Uint8Array(KEY_BYTES);
  crypto.getRandomValues(bytes);
  const secret = `catk_${bytesToBase64Url(bytes)}`;
  const keyPrefix = secret.slice(0, 12);
  const keyHash = await hashApiKey(secret);
  const id = newId("key");
  const createdAt = new Date().toISOString();

  await getDB()
    .prepare(
      `INSERT INTO tenant_api_keys
         (id, tenant_id, name, key_prefix, key_hash, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, tenantId, trimmed, keyPrefix, keyHash, actorEmail, createdAt)
    .run();
  await writeAudit(tenantId, actorEmail, "api_key", `API key ${trimmed} created (${keyPrefix}…)`);

  return {
    id,
    tenantId,
    name: trimmed,
    keyPrefix,
    createdBy: actorEmail,
    createdAt,
    lastUsedAt: null,
    revokedAt: null,
    secret,
  };
}

export async function revokeTenantApiKey(
  tenantId: string,
  actorEmail: string,
  keyId: string,
): Promise<TenantApiKey> {
  const existing = await getDB()
    .prepare(
      `SELECT id, tenant_id, name, key_prefix, created_by, created_at, last_used_at, revoked_at
       FROM tenant_api_keys WHERE id = ? AND tenant_id = ?`,
    )
    .bind(keyId, tenantId)
    .first<Parameters<typeof mapKey>[0]>();
  if (!existing) throw new Error("API key not found.");
  if (existing.revoked_at) return mapKey(existing);

  const revokedAt = new Date().toISOString();
  await getDB()
    .prepare(`UPDATE tenant_api_keys SET revoked_at = ? WHERE id = ? AND tenant_id = ?`)
    .bind(revokedAt, keyId, tenantId)
    .run();
  await writeAudit(
    tenantId,
    actorEmail,
    "api_key",
    `API key ${existing.name} revoked (${existing.key_prefix}…)`,
  );
  return mapKey({ ...existing, revoked_at: revokedAt });
}

export async function authenticateApiKey(secret: string): Promise<{
  key: TenantApiKey;
  tenantId: string;
  tenantName: string;
} | null> {
  const trimmed = secret.trim();
  if (!trimmed.startsWith("catk_")) return null;
  const keyHash = await hashApiKey(trimmed);
  const row = await getDB()
    .prepare(
      `SELECT k.id, k.tenant_id, k.name, k.key_prefix, k.created_by, k.created_at, k.last_used_at, k.revoked_at,
              t.name AS tenant_name, IFNULL(t.active, 1) AS tenant_active, k.key_hash
       FROM tenant_api_keys k
       JOIN tenants t ON t.id = k.tenant_id
       WHERE k.key_hash = ?`,
    )
    .bind(keyHash)
    .first<
      Parameters<typeof mapKey>[0] & { tenant_name: string; tenant_active: number; key_hash: string }
    >();
  if (!row) return null;
  if (!hashesEqual(row.key_hash, keyHash)) return null;
  if (row.revoked_at) return null;
  if (!row.tenant_active) return null;

  const lastUsedAt = new Date().toISOString();
  await getDB()
    .prepare(`UPDATE tenant_api_keys SET last_used_at = ? WHERE id = ?`)
    .bind(lastUsedAt, row.id)
    .run()
    .catch(() => {});

  return {
    key: mapKey({ ...row, last_used_at: lastUsedAt }),
    tenantId: row.tenant_id,
    tenantName: row.tenant_name,
  };
}
