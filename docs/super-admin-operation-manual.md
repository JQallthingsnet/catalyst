# Catalyst Super admin operation manual

Portal: [https://catalyst.allthingsnet.io](https://catalyst.allthingsnet.io)

This manual is for ATN Super admins. It covers day-to-day operation of Catalyst after sign-in, with portal screenshots and notes on what to check on each page. Reseller first-login steps are in [reseller-onboarding-runbook.md](./reseller-onboarding-runbook.md).

Screenshots below are from a newly set-up organisation, so some lists and KPI counts are empty. Production pages show the same layout with live SIMs, plans, and invoices.

## 1. Role and sign-in

Super admins operate ATN Platform. They are not a reseller organisation.

1. Open the portal and enter an invited Super admin email (or an email listed in `SUPER_ADMIN_EMAIL`).
2. Enter the 8-digit passcode sent to that email.
3. Confirm the header shows **ATN Platform** and **View as Super admin**.

Sign-in is invite-only. Unknown emails cannot self-register.

![Super admin Dashboard after sign-in. Top left is ATN Platform / ATN operations. The header has View as Super admin, Help, and Sign out. The Open Help card sits above platform KPIs.](/help/sa-dashboard.png)

After sign-in, the Dashboard is the home page. Use the left menu for Overview, Estate, Commercial, and Operations. Open **Help** from the left menu or the header if you need this manual again.

### View as

Use **View as** in the header to preview another role:

| View as | Use it to |
| --- | --- |
| Super admin | ATN commercial, estate, and platform operations |
| Reseller admin | That organisation’s Settings, SIMs, retail plans, orders, invoices, API keys |
| Reseller operator | Assign and lifecycle only |

When viewing as Reseller admin, pick the organisation in **Manage reseller**. Super admin has no Settings page; **View as Reseller admin** is how you open that organisation’s Settings.

![Reseller admin preview. The top-left name becomes the organisation, with Supported by ATN Catalyst. The header shows Manage reseller and View as Reseller admin.](/help/rs-dashboard.png)

When the preview is on, the left menu changes to the reseller menu (SIMs, Customers, Retail plans, Settings). Switch **View as** back to Super admin to return to ATN operations.

## 2. Super admin menu

| Area | Page | Purpose |
| --- | --- | --- |
| Overview | Dashboard | Platform KPIs and recent activity |
| Overview | Pools | Supplier-code (Jasper rate plan) pools |
| Overview | Usage | Per-SIM cycle-to-date usage |
| Overview | Alerts | Pool digests, Order SIMs email, plan/lifecycle email |
| Estate | Estate | ACMA bird’s-eye of resellers, SIMs, customers |
| Estate | CC snapshot | Control Center device copy, Sync, Auto poll |
| Estate | Plan changes | Reseller Plan move log and daily CSV |
| Estate | IMEI changes | IMEI change log |
| Commercial | Contract | Onboard and bind resellers |
| Commercial | Catalogue | SIM product SKUs |
| Commercial | Plans | Reseller Plans and supplier mapping |
| Commercial | Orders | Order SIMs and Sell stock |
| Commercial | Invoices | Monthly bill for one or all resellers |
| Operations | Logs | Audit log and CSV export |
| Operations | Admin | Organisations, invites, Super admins |

![Super admin Estate page. Use this bird’s-eye view for organisations, SIM counts, and Open. Sell stock is on the right of the heading.](/help/sa-estate.png)

Estate is the fastest way to see which resellers exist, whether a Control Center Customer is bound, and how many SIMs are in Catalyst. Open an organisation for customer and ICCID detail, or start Sell stock from Estate or Orders.

## 3. Commercial rules Catalyst enforces

- ICCID is the unique SIM identifier.
- Organisation name is unique and appears top-left for that reseller.
- A **Reseller Plan** binds to one organisation (1:1). Catalogue SKUs bind 1:many.
- Binding a plan does not move SIMs. It only allows the reseller to use that plan.
- A reseller with no bound plan cannot receive sell stock.
- Sell stock runs **once** per organisation: bind a Control Center **Customer**, then import SIMs. Later SIMs arrive via **Sync**.
- Assign SIMs (reseller → end customer) is separate from Sell stock. Physical shipping is outside Catalyst.
- Unit Price (AUD) on Contract is what ATN charges the reseller per SIM on invoice. If two Reseller Plans appear on the same Sydney day, the higher unit price is billed (tie: default plan, then name).
- Inclusive Data / SMS / Voice of `0` means PAYG.
- Signed contract PDF: PDF only, max 10 MB. Super admin and that reseller admin can view and download it.

## 4. Onboard a reseller

Do this on **Contract**, in order.

![Contract index. Create the organisation in block 1, then open it. Use Create Reseller Plan and Catalogue from this page if those records do not exist yet.](/help/sa-contracts.png)

The Contract index is the onboarding home. **Ready contracts** stays at 0 until an organisation has at least one Reseller Plan and one catalogue SKU. Open the organisation name to finish the remaining blocks.

### 4.1 Create the organisation

1. Open **Contract**.
2. Under **1. Create organisation**, enter a unique name and create it.
3. Open the organisation.

### 4.2 Bind Reseller Plans

1. Create missing SKUs on **Catalogue** first if the reseller will Order SIMs.
2. On the organisation Contract page, click **Create Reseller Plan** (returns here after create), or bind an existing unbound plan.
3. For each bound plan:
   - Set **Unit Price (AUD)**.
   - Mark one plan **Default** for bulk import.
4. Unbind a plan only when it should leave that organisation. Keep at least one catalogue SKU while plans remain on the contract.

![Organisation Contract page. Block 2 is Reseller Plans (1:1). Block 3 is Catalogue. Block 4 invites reseller admins. The signed PDF upload is at the top.](/help/sa-contract-org.png)

This page is the per-reseller checklist. A red **Needs catalogue + rate plan** badge means the reseller cannot go live yet. Create or bind at least one Reseller Plan, tick catalogue SKUs, invite a Reseller admin, and upload the signed PDF.

A Reseller Plan is 1:1. A plan already bound to another organisation does not appear as unbound.

When creating a plan, set:

- Reseller Plan name (`modem_ID` style name used in Catalyst)
- Supplier and Control Center rate plan / communication plan
- Data MB, SMS, and voice minutes (`0` = PAYG)

Map supplier details on **Plans**. Bind the plan on **Contract**.

![Plans list. Create Reseller Plans here, then bind them on Contract. Filters cover supplier code, Reseller Plan, supplier, and status.](/help/sa-plans.png)

Plans is the catalogue of Reseller Plans. If this list is empty, create a plan before you try to bind one on Contract.

### 4.3 Bind catalogue

1. Click **Manage catalogue** or tick SKUs on the organisation Contract page.
2. Tick every product that organisation may order.
3. Keep at least one SKU while Reseller Plans remain on the contract.

![Catalogue. Create SIM types such as eSIM, Nano, or MFF2 Industrial. Only active SKUs can be bound on Contract and used on Order SIMs.](/help/sa-catalogue.png)

Catalogue holds the physical or eSIM products ATN sells. If this list is empty, **Order SIMs** will tell the reseller that no SKUs exist.

**Order SIMs** only lists active SKUs bound to that reseller.

### 4.4 Invite people

On the organisation Contract page, invite one or more **Reseller admins**. Multiple admins are allowed as backup. Operators can be invited here or later by a reseller admin from Settings.

Admin can also invite a Super admin, a backup reseller admin, or an operator.

### 4.5 Upload the signed PDF

Upload the signed contract PDF on the organisation Contract page. The organisation shows **Ready** when it is active and has at least one Reseller Plan and one catalogue SKU.

## 5. Put SIMs into a reseller warehouse

### 5.1 First bind (Sell stock, once per organisation)

Do this after Contract is ready.

1. In Control Center, set **Customer** on the SIMs that belong to this reseller.
2. On **CC snapshot**, run **Sync now** so those SIMs are in the Catalyst copy.
3. Open **Estate → Sell stock** (or **Orders → Sell stock**).
4. Choose the unbound organisation, the Control Center Customer, default Reseller Plan, and optional PO.
5. Submit. Catalyst binds that Customer to the organisation and imports the SIMs.

![Sell stock wizard. Step 1 chooses the reseller. An organisation with no Contract shows No contract — bind on Contract first, so finish Contract before continuing.](/help/sa-sell-stock.png)

Sell stock is a two-step bind. If the organisation has no Reseller Plan, Catalyst blocks Continue. After a successful bind, do not run Sell stock again for that organisation.

First import:

- If Jasper `modem_ID` is set, Catalyst mirrors it as the Reseller Plan (this can be off-contract).
- If `modem_ID` is empty, Catalyst uses Supplier code when exactly one match exists, otherwise the contract default.

Each Control Center Customer can bind to only one reseller.

### 5.2 Later SIMs

After the bind, do not Sell stock again for that organisation. Add or move SIMs in Control Center, then **Sync**. New SIMs with that Customer appear in the reseller warehouse.

### 5.3 Fulfil Order SIMs

Reseller **Order SIMs** creates a Submitted order. Super admin advances it:

| Current status | Super admin action | Meaning |
| --- | --- | --- |
| Submitted | Accept | ATN will fulfil. Reseller can no longer revoke. |
| Accepted | Mark shipped | Plastic handed to courier, or eSIM provisioned / sent. |
| Shipped | Mark received | SIMs are with the reseller under their CC Customer. Sync so they appear in Catalyst. |

![Orders. Filter by organisation, type, status, SKU, and Sydney dates. Sell stock is the button on the right. Open a Submitted Order SIMs row to Accept, Ship, or Receive.](/help/sa-orders.png)

Use Orders as the daily fulfilment queue. **Type = Order SIMs** is reseller demand. **Type = Sell stock** is the one-time warehouse bind.

A reseller can revoke an Order SIMs while it is still Submitted. After Accept, only Super admin can cancel.

Physical courier and eSIM delivery sit outside Catalyst. Jasper remains the radio source of truth.

## 6. Control Center snapshot

Pages read the Catalyst copy, not live Jasper.

On **CC snapshot**:

- **Sync now** catch-up pages Search until the window is complete.
- **Auto poll** runs on the Worker schedule. Turn it off locally with `CC_AUTO_POLL=false`.
- Filter, export, and import the device copy as needed.
- After Sell stock or Mark received, Sync before expecting SIMs in Estate or the reseller warehouse.

![Control Center snapshot. Auto poll, Probe Jasper, Import ICCIDs, Export CSV, and Sync device list now sit under the heading. Devices in copy and Activated are the health counts. Filters search the local copy.](/help/sa-cc-snapshot.png)

If **Devices in copy** is 0 and the list is incomplete, turn **Auto poll** on or run **Sync device list now**. Estate, Sell stock, and reseller SIMs all read this copy. A live Jasper change does not appear in Catalyst until Sync or Auto poll writes it.

IMEI and plan snapshots overwrite in place. Plan changes and IMEI changes keep the history logs.

## 7. Plans, allowances, and billing

### 7.1 Reseller Plans

On **Plans**, create, map, deactivate, or open a plan. Deactivate hides the plan from resellers and blocks sell / retail copy. Delete only after deactivate, when no SIMs remain, and confirm by typing the plan name.

On the plan page, check contracted resellers, who is buying (has SIMs), volume, and top SIMs.

### 7.2 Allowances

On **Pools** (Super admin view):

- **Supplier code allowances** apply to Jasper rate plans.
- **Reseller Plan allowances** are the inclusive Data / SMS / Voice per SIM (`0` = PAYG).

![Super admin Pools. Charts group by Supplier code. Use Supplier code allowances and Reseller Plan allowances to set inclusive Data / SMS / Voice.](/help/sa-pools.png)

Reseller pool charts group by Reseller Plan. Super admin pool charts group by Supplier code. If there are no daily points, open Pools after Sync, or wait for the daily snapshot.

### 7.3 Invoices

Open **Invoices**. Super admin can view all resellers or one organisation, for the current or a previous Sydney month.

![Invoices. Pick the Sydney month and organisation, then Apply. Bill summary shows Total, SIM charges, and Pool top-ups. Export invoice (Excel) is on the right.](/help/sa-invoices.png)

The bill is:

- SIM charges = contract unit price × billed ICCIDs
- Plus pool top-ups for that month
- Total due = SIM charges + pool top-ups

Export Excel from the Invoices page. Figures are as of the cycle day after the 11:59 pm Sydney refresh (or today while the month is open). If the total is $0 while SIMs exist, check that Contract unit prices are set.

## 8. Daily and weekly operations

### Start of day

1. Check **Dashboard** KPIs and recent logs.
2. Open **CC snapshot**. Confirm Auto poll / last Sync is current.
3. Open **Orders**. Accept, ship, or receive pending Order SIMs.
4. Open **Alerts** if Order SIMs or usage emails were missed.

### During the day

- Fulfil new Order SIMs.
- After Jasper Customer or inventory changes, Sync.
- If a reseller asks for a contract change, update Contract (plans, unit price, catalogue). Only ATN can change those lines.
- Use **View as Reseller admin** to reproduce a reseller issue, including Settings and API keys.
- Use **Plan changes** when a SIM’s Reseller Plan moved. **Snapshot differs / Push** are Super admin only and compare Control Center with Catalyst; they do not change reseller billing.

### Month end / invoice

1. Confirm Sync and pool snapshots are current.
2. Open **Invoices**, pick the Sydney month, export Excel.
3. Check top-ups and ICCID charges against Contract unit prices.

## 9. Alerts and mail

On **Alerts** (Super admin):

- Save Order SIMs notification recipients.
- Save pool digest threshold and/or recipients.
- Recipients also get immediate email on Reseller Plan or SIM lifecycle changes.
- Digests send near Sydney midnight, once per calendar day, when both threshold and recipients are saved.
- Use **Send usage digest** to send a digest now.

![Alerts. Order SIMs recipients are the ATN mailbox list. Pool usage needs a threshold plus recipients before daily digests send. Send digest now sends immediately.](/help/sa-alerts.png)

The 80% value in the threshold field is only a placeholder. Type the number you want to save. Login codes and invites use the same mail path (Resend preferred).

## 10. Admin: organisations and people

On **Admin**:

- Rename an organisation (same name the reseller sees top-left).
- **Open** to preview as that reseller.
- Invite Super admins, reseller admins, or operators.
- Review recent invites across all organisations.

![Admin. Rename, Deactivate, and Open sit on each organisation. Send invite can create a Super admin or add a backup reseller admin. Super admins are listed below.](/help/sa-admin.png)

Deactivate blocks member sign-in and keeps data. Delete only after deactivate, and confirm by typing the organisation name. Delete removes the organisation and its Catalyst records. Control Center `cc_devices` is not deleted.

## 11. Logs

**Logs** lists audit events. Super admin sees all organisations and can export CSV. Reseller admins see only their organisation.

## 12. Support a reseller

When a reseller cannot proceed, check in this order:

1. Organisation active?
2. Contract has at least one Reseller Plan and one catalogue SKU?
3. Unit price set if they expect a non-zero invoice?
4. Sell stock completed (CC Customer bound)?
5. Sync after Jasper Customer / receive?
6. Reseller created retail plans before Assign?
7. For website integration: they create keys on Settings while viewed as Reseller admin.

![Reseller Settings while previewing as Reseller admin. Website API keys is the bottom block: enter a key name, Create API key, then copy the secret once.](/help/rs-settings.png)

API keys are not on the Super admin Contract page. Open **View as → Reseller admin**, select the organisation, then **Settings → Website API keys**.

## 13. What Super admin does not do on behalf of the reseller

After stock is in the warehouse, the reseller:

- Creates retail plans
- Creates end customers
- Assigns ICCIDs
- Changes lifecycle
- Orders more SIMs
- Buys pool top-ups
- Creates website API keys

Use **View as** only to preview or support. Day-to-day assign and retail pricing belong to the reseller.
