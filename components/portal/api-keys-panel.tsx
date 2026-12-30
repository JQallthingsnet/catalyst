"use client";

import { useState } from "react";
import { btnPrimary, btnSecondary } from "@/lib/portal/button-styles";

export type ApiKeyRow = {
  id: string;
  name: string;
  keyPrefix: string;
  createdLabel: string;
  lastUsedLabel: string | null;
  revokedAt: string | null;
};

export function ApiKeysPanel({ initialKeys }: { initialKeys: ApiKeyRow[] }) {
  const [keys, setKeys] = useState(initialKeys);
  const [name, setName] = useState("");
  const [secret, setSecret] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function createKey() {
    setBusy(true);
    setError("");
    setCopied(false);
    try {
      const res = await fetch("/api/portal/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = (await res.json()) as {
        error?: string;
        key?: { id: string; name: string; keyPrefix: string; secret?: string };
      };
      if (!res.ok || !data.key) {
        setError(data.error ?? "Could not create API key.");
        return;
      }
      setSecret(data.key.secret ?? "");
      setName("");
      setKeys((current) => [
        {
          id: data.key!.id,
          name: data.key!.name,
          keyPrefix: data.key!.keyPrefix,
          createdLabel: "Just now",
          lastUsedLabel: null,
          revokedAt: null,
        },
        ...current,
      ]);
    } catch {
      setError("Could not create API key.");
    } finally {
      setBusy(false);
    }
  }

  async function revokeKey(id: string) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/portal/api-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke", id }),
      });
      const data = (await res.json()) as { error?: string; key?: { revokedAt?: string | null } };
      if (!res.ok) {
        setError(data.error ?? "Could not revoke API key.");
        return;
      }
      setKeys((current) =>
        current.map((key) =>
          key.id === id ? { ...key, revokedAt: data.key?.revokedAt ?? new Date().toISOString() } : key,
        ),
      );
    } catch {
      setError("Could not revoke API key.");
    } finally {
      setBusy(false);
    }
  }

  async function copySecret() {
    if (!secret) return;
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void createKey();
        }}
      >
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Key name, e.g. Website production"
          className="h-10 min-w-56 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-ink"
        />
        <button type="submit" disabled={busy} className={btnPrimary}>
          {busy ? "Saving…" : "Create API key"}
        </button>
      </form>

      {secret ? (
        <div className="mt-4 rounded-xl border border-accent/40 bg-canvas/50 p-3">
          <p className="text-xs text-quiet">Copy this key now. Catalyst will not show it again.</p>
          <p className="mt-2 break-all font-mono text-sm text-ink">{secret}</p>
          <button type="button" onClick={() => void copySecret()} className={`${btnSecondary} mt-3`}>
            {copied ? "Copied" : "Copy key"}
          </button>
        </div>
      ) : null}

      {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}

      <ul className="mt-4 space-y-2 text-sm">
        {keys.length === 0 ? <li className="text-quiet">No API keys yet.</li> : null}
        {keys.map((key) => (
          <li
            key={key.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-3 py-2"
          >
            <div>
              <p className="text-ink">{key.name}</p>
              <p className="font-mono text-xs text-quiet">
                {key.keyPrefix}… · created {key.createdLabel}
                {key.lastUsedLabel ? ` · last used ${key.lastUsedLabel}` : ""}
                {key.revokedAt ? " · revoked" : ""}
              </p>
            </div>
            {key.revokedAt ? (
              <span className="text-xs text-quiet">Revoked</span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void revokeKey(key.id)}
                className={btnSecondary}
              >
                Revoke
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
