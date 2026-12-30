# ATN Catalyst

All Things Network Catalyst is the reseller MVNE portal on Cisco IoT Control Center. Next.js (App Router, TypeScript) on Cloudflare Workers via [vinext](https://vinext.dev/).

Requires **Node.js 22+**.

Visual theme follows allthingsnet.io. Interaction follows Atomic-style 3-step wizards. Control Center is the source of radio/SIM state; Catalyst D1 is the source of tenants, customers, plans, orders, and commercial pools.

## Contract book

**Contract** (`/dashboard/contracts`) is the reseller onboarding and commercial book. Super admin flow: **create organisation** (unique name) → **Reseller Plan** bind (1:1) → **catalogue** bind (1:many) → **invite reseller admin(s)** → **upload signed PDF**. Reseller admins see their lines, allowances, and can **view/download** the signed PDF (operators cannot open Contract). PDFs are stored in R2 (`CONTRACTS` → `catalyst-contracts`). The same ATN plans appear under **Plans**, where super admin maps each line to a **supplier** rate plan. A reseller with zero bound plans cannot receive sell stock. Mark one rate plan as **default** for bulk transfers (must match Jasper TCode when supplier is Control Center).

## Plans (three layers)

Every SIM can carry three plan records. They are different commercial relationships, not three SKUs of the same product.

| Layer | Who it is between | What it is |
| --- | --- | --- |
| Control Center rate plan | ATN ↔ Cisco IoT Control Center | Network / radio mapping. Super admin only. |
| ATN plan (Plan 1) | ATN ↔ reseller | The contracted wholesale plan. Created by super admin and **bound** to one or more resellers; only those resellers see it. Same T&Cs for every bound reseller. |
| Retail plan | Reseller ↔ end customer | A copy of an ATN plan with a customer-facing name, MB per SIM, and price per SIM. |

**Who sees which layer**

- Super admin: all three (CC rate plan, ATN plan, retail).
- Reseller admin: ATN plan + retail. Not the CC mapping.
- Operator: retail only. They pick a customer name and a retail plan.

**How stock gets onto a plan**

1. Super admin **creates catalogue SKUs** (form factor products) under Catalogue, then **creates** an ATN plan (mapped to a Control Center rate plan) and **binds** the reseller(s) on that contract. Unbound resellers never see the plan. Super admin can later bind/unbind, **deactivate** (hides from resellers; blocks sell/retail copy), or **delete** (after deactivate, no SIMs left, confirm by typing the plan name).
2. Binding the contract does **not** move SIMs. The reseller is allowed to buy that plan.
3. Super admin **sells stock** into that reseller’s warehouse. Catalyst takes free ICCIDs from the Control Center copy (same CC rate plan and communication plan, Inventory/Ready, not already in a warehouse), oldest first. Sell stock is refused until the contract exists and enough free SIMs are in the copy.
4. **Bought** means SIMs on that plan exist in the warehouse. A signed contract with an empty warehouse is contracted, not buying.
5. Reseller admin **copies** a contracted ATN plan into a retail plan (name, data allowance, price) for operators to sell.
6. Operator **assigns** a warehouse SIM to a customer and a retail plan. At that moment the SIM has no retail plan yet; it already has the ATN plan from step 3.

After that setup, a reseller can keep using the Catalyst portal **or** call the partner API from their own website. A reseller admin creates keys under **Settings → Website API keys**. Send `Authorization: Bearer catk_…`. Keys are hashed at rest and scoped to that organisation.

| Method | Path | Use |
| --- | --- | --- |
| GET | `/api/v1/me` | Organisation + key |
| GET | `/api/v1/contract` | Contracted Reseller Plans + allowances |
| GET | `/api/v1/catalogue` | Catalogue SKUs on contract |
| GET/POST | `/api/v1/retail-plans` | List or create retail plans |
| GET/POST | `/api/v1/customers` | List or create end customers |
| GET | `/api/v1/sims` | Warehouse / assigned SIMs |
| POST | `/api/v1/sims/assign` | Assign ICCIDs to a customer + retail plan |
| POST | `/api/v1/sims/lifecycle` | Activate / deactivate (`action` or Jasper `status`) |
| GET | `/api/v1/usage` | Cycle-to-date usage vs Reseller Plan allowance |

**Assign matching**

The retail plan must be a copy of the ATN plan already on that SIM. If the reseller is contracted for three ATN plans, they may copy all three into retail catalogues. A SIM sold into the warehouse on Plan 1 can only take a retail copy of Plan 1, not Plan 2 or Plan 3. Changing ATN plan after sale is not part of assign.

**Plan 1 metrics (super admin)**

On an ATN plan page: which resellers are contracted, which are buying (have SIMs), current volume snapshot, SIMs sold per reseller, and top SIMs by current volume. Catalyst stores a snapshot (ICCID, CC status, rate plan, communication plan; IMSI / MSISDN / volume when those APIs are wired), not CDR history.

**Control Center copy**

CC is the radio source. Pages read D1, not Jasper. Super admin Dashboard and **CC snapshot** (`/dashboard/estate/cc`) show the Control Center device copy (ICCID, IMEI, IMSI, MSISDN, status, plans, customer, account, IPs, usage, session, dates, custom fields). Sync runs, in order:

1. `GET /rws/api/v1/devices` — each CC device is a SIM we sell. Results are paged (`pageSize` 50). Repeat the **same** call with `pageNumber` 1, 2, … until `lastPage` is true, then write every ICCID into D1.
2. `GET /rws/api/v1/bulk/devices/{iccid1,iccid2,…}` — batch device details (up to 50 ICCIDs). Falls back to per-ICCID `GET /devices/{iccid}` if bulk is missing or role-denied.
3. `GET /rws/api/v1/devices/{iccid}/ctdUsages` — cycle-to-date data bytes
4. `GET /rws/api/v1/devices/{iccid}/sessionInfo` — in session

One HTTP call at a time, at most 5/s. **Sync now** catch-up pages Search (`pageNumber` only, same `modifiedSince`) until Jasper `lastPage`, with a progress bar; Auto poll is off during catch-up and turns on when the window is complete. **Auto poll** (cron every 6 hours, ~8 min budget, ~600 Jasper calls/tick) does short incremental Search, then oldest session/usage first (Cycle to date MB + In session, target ≥ once/day), then a capped daily details wave (so details backlog cannot starve usage/session). Enrich queue SELECTs are index-shaped (no `COALESCE` / `IS NULL` in `ORDER BY`; partial indexes in migration 0021) so free-tier **daily** rows_read (5M/day) is not burned by full-table scans. Locally you can set `CC_AUTO_POLL=false` to force cron off. Auth is HTTP Basic: Base64 of `JASPER_ACCOUNT_NAME:JASPER_API_KEY` (colon, no space). Set `JASPER_ACCOUNT_ID` if your Control Center returns `AccountId is required` on device search (many production accounts do). Do not put these in `wrangler.jsonc`. No CDR history — snapshots overwrite in place.

## Auth

Passwordless login: enter an **invited** email, receive an 8-digit passcode, then open the dashboard. Sign-in is invite-only — unknown emails cannot register themselves. Listed **super admins** (`SUPER_ADMIN_EMAIL`) may always sign in.

Set `SUPER_ADMIN_EMAIL` (your login email, comma-separated for more than one) in `.dev.vars` locally and as a Worker variable in production. That email is a super admin on every request (synced into `super_admins` with `added by env`). Their home tenant is **ATN Platform**, not a reseller — if an earlier sign-in created “My organisation”, it is renamed on the next load. After sign-in, **Admin** can invite super admins, reseller admins, and operators by email (same Resend / mail path as login codes). Reseller admins invite operators from **Settings**. Super admins use **Estate** as the ACMA view across organisations. **Admin** renames, **deactivates**, or **deletes** resellers: deactivate blocks member sign-in and keeps data; delete (only after deactivate, confirm by typing the org name) permanently removes the org, members, SIMs, customers, plans, orders, and invites. Control Center `cc_devices` is not deleted. Creates reseller orgs and invites operators bound to a reseller. **View as** Reseller admin opens that reseller’s **Settings** (org name + invite operators into that org only). View as Super admin has no Settings — use Admin. Invite a reseller admin with a new organisation name to create a separate reseller. Plan create / contract / sell stock / retail copy / assign is described under **Plans (three layers)**.

Local testing can show the code on the page (`AUTH_DEV_RETURN_CODE=true` in `.dev.vars`). Production should send the code by email and set `AUTH_SECRET`.

**Preferred:** Resend. Put the API key in Worker secret `resend_api_key`. Mail sends as `ATN Catalyst <notifications@notify.allthingsnet.io>` (domain `notify.allthingsnet.io`). Override with Worker variable `RESEND_FROM` if needed.

**Fallback:** Gmail SMTP via Worker JSON secret `gmail-smtp-keys` (same shape as Auking):

```json
{
  "gmail-smtp-email": "you@gmail.com",
  "gmail-smtp-password": "your-app-password",
  "gmail-smtp-host": "smtp.gmail.com",
  "gmail-smtp-port": "465"
}
```

## Scripts

- `npm run dev` starts the local vinext development server
- `npm run build` builds Worker-ready production output
- `npm run start` runs the built Worker locally with Wrangler
- `npm run deploy` deploys to Cloudflare Workers
- `npm run db:migrate:local` applies D1 migrations locally
- `npm run db:migrate:remote` applies D1 migrations on Cloudflare
- `npm run cf-typegen` generates Cloudflare binding types

## Deploy

```sh
npx wrangler login
npm run db:create
# Put the printed database_id into wrangler.jsonc
npm run db:migrate:remote
npx wrangler r2 bucket create catalyst-contracts
npx wrangler secret put AUTH_SECRET
npx wrangler secret put resend_api_key
# Legacy: npx wrangler secret put gmail-smtp-keys
npx wrangler secret put JASPER_ACCOUNT_NAME
npx wrangler secret put JASPER_API_KEY
npx wrangler secret put JASPER_ACCOUNT_ID
npm run deploy
```

Git-connected **Workers Builds** is separate from `npm run deploy`. The builder already has Node 24; this repo pins that in `.nvmrc`. If a Git build fails on `Installing nodejs …`, turn off **Build cache** in the Worker **Settings → Build**, remove any dashboard `NODE_VERSION` override, and retry.
