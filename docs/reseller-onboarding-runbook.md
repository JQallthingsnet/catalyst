# Catalyst reseller onboarding runbook

Portal: [https://catalyst.allthingsnet.io](https://catalyst.allthingsnet.io)

This runbook is for a **Reseller admin** going live on ATN Catalyst, with portal screenshots and notes on what to check on each page. ATN Super admin setup is in [super-admin-operation-manual.md](./super-admin-operation-manual.md).

Operators can assign SIMs and change lifecycle. They cannot open Contract, Settings, Orders, or Invoices.

Screenshots below are from a newly set-up organisation, so some lists and KPI counts are empty. After ATN binds stock, the same pages fill with your ICCIDs, plans, and invoices.

## 0. Before you start

ATN must finish Contract setup for your organisation:

- Organisation created and active
- At least one Reseller Plan bound, with unit price
- Catalogue SKUs ticked if you will Order SIMs
- At least one Reseller admin invited
- Signed PDF uploaded if required
- Control Center Customer bound (Sell stock) so SIMs appear in your warehouse

If any of those are missing, stop and ask ATN. Only ATN can add or remove Reseller Plans and catalogue SKUs.

Inclusive Data / SMS / Voice on each Reseller Plan is set by ATN. `0` means PAYG.

## 1. First sign-in

1. Open the portal.
2. Enter the invited Reseller admin email. Unknown emails cannot register.
3. Enter the 8-digit passcode from email.
4. Confirm the top-left name is your organisation, with “Supported by ATN Catalyst”.

If sign-in is blocked, the organisation may be deactivated. Contact ATN.

![Reseller Dashboard after sign-in. Top left is your organisation name and Supported by ATN Catalyst. Open Help for this runbook. KPIs show SIMs active, pool used, open orders, and activations.](/help/rs-dashboard.png)

After sign-in, Dashboard is home. Use the left menu for Pools, Usage, Alerts, SIMs, Customers, Contract, Retail plans, Orders, Invoices, Logs, and Settings. Open **Help** from the left menu or header whenever you need this runbook.

## 2. Confirm Contract

Open **Contract**.

Check:

- Signed PDF is present if ATN uploaded one. You can view and download it.
- Each Reseller Plan shows Data MB, SMS, voice minutes, default flag, and SIM count.
- Catalogue lists the products you may order.

![Reseller Contract. This page is read-only. Check the signed PDF, Reseller Plans and allowances, and catalogue products. Contact ATN for any change.](/help/rs-contract.png)

Contract is your agreement with ATN. You cannot edit the lines. If a plan appears under **Also on your SIMs (from Jasper)** and is not on Contract, allowances still apply on Pools, Usage, and Invoices. Ask ATN to bind it if you need Change plan or Order from that line.

## 3. Settings and team

Open **Settings**.

1. Confirm or rename the organisation name.
2. Invite a backup Reseller admin if needed.
3. Invite Operators who will assign SIMs. Operators see only this organisation’s SIMs and customers.
4. Optional: create **Website API keys** if your own website will call Catalyst. See section 11.

![Settings. Rename the organisation, invite a backup admin or operators, and create Website API keys at the bottom. Copy a new key secret immediately; Catalyst will not show it again.](/help/rs-settings.png)

Settings is Reseller admin only. Operators cannot open this page. Website API keys is the last block: enter a key name, click **Create API key**, then store the `catk_…` secret. Revoke a key if it is leaked.

## 4. Create retail plans

Operators assign retail plans, not ATN Reseller Plans.

1. Open **Retail plans**.
2. Click **Create retail plan**.
3. Choose the contracted Reseller Plan to copy.
4. Set customer-facing name, data per SIM, and price per SIM.
5. Create at least one retail plan for each Reseller Plan you will sell.

![Retail plans. Create retail plan copies a contracted Reseller Plan. Operators assign these retail plans to ICCIDs. A plan in use on SIMs cannot be removed.](/help/rs-plans.png)

If this list is empty, Assign cannot finish. If Create retail plan has no contracted Reseller Plan to copy, ask ATN to bind a plan on Contract first.

A retail plan in use on SIMs cannot be removed.

Assign can move a SIM onto any contracted Reseller Plan that matches the chosen retail plan. If the warehouse plan differs, Catalyst applies the same rules as Change plan.

## 5. Confirm warehouse stock

Open **SIMs**.

You should see ICCIDs after ATN has bound your Control Center Customer and synced. If the list is empty:

- Ask ATN whether Sell stock is complete.
- Ask ATN to Sync after SIMs are under your Customer in Control Center.
- If you placed **Order SIMs**, wait until ATN marks the order Received and syncs.

![SIMs warehouse. Filter by ICCID, status, retail plan, customer, or usage. Assign SIMs is the button on the right. An empty list means stock is not in Catalyst yet.](/help/rs-sims.png)

SIMs is the warehouse and assigned inventory. Filter by ICCID, IMSI, MSISDN, customer, plan, state, or usage. Select rows to bulk-update status or retail plan, up to 100 SIMs.

## 6. Create end customers

Open **Customers**.

1. Add each end customer name.
2. Rename if needed.
3. Removing a customer leaves the SIMs in your inventory.

![Customers. Add a customer name, then Assign SIMs. Removing a customer leaves those SIMs in your inventory.](/help/rs-customers.png)

Create customers before Assign. Each row shows how many SIMs are assigned to that customer.

## 7. Assign SIMs

From **SIMs**, click **Assign SIMs**.

1. Select ICCIDs in your warehouse.
2. Choose the end customer.
3. Choose a retail plan copied from a contracted Reseller Plan.
4. Confirm.

![Assign SIMs. Step 1 chooses the end customer. Step 2 picks warehouse ICCIDs and a retail plan. If no retail plan exists, create one on Retail plans first.](/help/rs-assign.png)

Physical shipping of plastic SIMs is outside Catalyst. Assign only maps ICCID → customer + retail plan.

ICCID is the unique identifier for every SIM.

## 8. Activate and change lifecycle

On **SIMs**, set Jasper status for one SIM or a selected set.

Portal targets: Inventory, Test ready, Activation ready, Activated, Deactivated, Retired. Purged and Replaced cannot be set from Catalyst. Control Center can still reject a target; Jasper remains source of truth.

Lifecycle emails go to recipients saved on **Alerts**.

## 9. Change Reseller Plan

On **SIMs**, change Reseller Plan any time within contracted plans, in any SIM state.

**Plan changes** is the log of those moves. Export daily plans CSV for every Reseller Plan used per ICCID per Sydney day.

If two plans occur on the same Sydney day, ATN invoices the higher unit-price plan.

## 10. Order more SIMs

Open **Orders → Order SIMs**.

1. Choose a catalogue product ATN ticked for your organisation.
2. Enter quantity, logistics or eSIM destination, and optional PO.
3. Submit.

![Orders. Submitted Order SIMs can be revoked until ATN accepts. Use Order SIMs on the right to place a new order.](/help/rs-orders.png)

![Order SIMs wizard. Step 1 lists catalogue products ATN bound to your contract. If this list is empty, ask ATN to tick SKUs on Contract.](/help/rs-order-sims.png)

You can revoke the order until ATN accepts it. After Accept, contact ATN to cancel.

ATN then Accepts → Marks shipped → Marks received. After Received, ATN syncs and the SIMs appear in your warehouse.

## 11. Website API (optional)

Use this when your own website will resell through Catalyst, alongside the portal or on its own.

1. Open **Settings → Website API keys**.
2. Enter a key name and click **Create API key**.
3. Copy the `catk_…` secret immediately. Catalyst will not show it again.
4. Call `/api/v1` with `Authorization: Bearer <key>`.
5. Revoke a key if it is leaked or unused.

Up to 10 active keys per organisation. Keys are scoped to your organisation only.

| Method | Path | Use |
| --- | --- | --- |
| GET | `/api/v1/me` | Organisation and key |
| GET | `/api/v1/contract` | Contracted Reseller Plans and allowances |
| GET | `/api/v1/catalogue` | Catalogue SKUs on contract |
| GET / POST | `/api/v1/retail-plans` | List or create retail plans |
| GET / POST | `/api/v1/customers` | List or create end customers |
| GET | `/api/v1/sims` | Warehouse and assigned SIMs |
| POST | `/api/v1/sims/assign` | Assign ICCIDs to a customer and retail plan |
| POST | `/api/v1/sims/lifecycle` | Set lifecycle (`action` or Jasper `status`) |
| GET | `/api/v1/usage` | Cycle-to-date usage vs Reseller Plan allowance |

## 12. Pools, usage, top-ups, alerts

**Pools** groups usage by Reseller Plan for your Control Center customer. Charts are one point per Sydney calendar day.

![Pools. After ATN binds your Control Center Customer, charts group usage by Reseller Plan. Buy top-up appears for plans with a data allowance.](/help/rs-pools.png)

If Pools says the organisation is not bound to a Control Center customer yet, ask ATN to finish Sell stock. If a Reseller Plan has a data allowance (not PAYG), you can **Buy top-up** in SIM units for the current Sydney month. Top-up applies immediately. No extra SIMs are shipped. The charge appears on Invoices.

**Usage** shows per-SIM cycle-to-date MB against the Reseller Plan allowance.

On **Alerts**:

- Save pool and SIM usage digest threshold and/or recipients.
- Recipients also get immediate email on Reseller Plan or lifecycle changes.
- Digests send near Sydney midnight when both threshold and recipients are saved.

## 13. Invoices

Open **Invoices** and pick the Sydney billing month.

![Invoices. Pick the Sydney month, then Apply. Bill summary is SIM charges plus pool top-ups. Export invoice (Excel) downloads the workbook.](/help/rs-invoices.png)

The bill is SIM charges (ATN unit price × billed ICCIDs) plus pool top-ups. Export Excel if you need the workbook. If the page opens and the total is $0 while SIMs are present, ask ATN whether unit prices are set on Contract.

## 14. Logs and IMEI history

**Logs** is your organisation’s audit trail.

**IMEI changes** lists ICCID IMEI moves. Export CSV if needed.

## 15. Go-live checklist

Tick these before handing work to Operators:

- [ ] Signed in as Reseller admin; organisation name is correct
- [ ] Contract shows the expected Reseller Plans, allowances, and catalogue
- [ ] Signed PDF visible if ATN uploaded one
- [ ] Backup Reseller admin invited
- [ ] Operators invited
- [ ] At least one retail plan created from each Reseller Plan you will sell
- [ ] Warehouse SIMs visible
- [ ] End customers created
- [ ] Test Assign of one ICCID succeeded
- [ ] Test lifecycle change succeeded
- [ ] Alert recipients saved
- [ ] Website API key created and stored if you use your own site
- [ ] Invoice page opens for the current month

## 16. Who to ask

| Need | Who |
| --- | --- |
| New Reseller Plan, allowance, unit price, catalogue SKU, signed PDF | ATN Super admin |
| First warehouse bind, Sync, Order SIMs fulfilment | ATN Super admin |
| Extra Reseller admin or Operator | You, in Settings |
| Assign, lifecycle, retail price | You or your Operators |
| Lost API key secret | Revoke the key and create a new one |

## 17. Common blockers

| Symptom | What to check |
| --- | --- |
| Cannot Order SIMs | Catalogue not bound, or SKU inactive. Ask ATN. |
| SIMs list empty | Sell stock / Received / Sync not done. Ask ATN. |
| Cannot create retail plan | No contracted Reseller Plan. Ask ATN. |
| Assign fails | Create customer and retail plan first. SIM must be in your warehouse. |
| Invoice $0 with SIMs present | ATN unit price may be unset. Ask ATN. |
| Cannot open Settings or Contract | You are signed in as Operator. Use a Reseller admin account. |
| Website API 401 | Key missing, mistyped, or revoked. Create a new key. |
