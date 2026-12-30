/**
 * Reseller isolation rules (enforced in code, not by the client):
 * - For resellers, tenantId comes only from membership, never from the request body.
 * - Super admins may switch organisation through a dedicated API that checks
 *   isListedSuperAdmin and that the tenant row exists. Reseller SIM / customer
 *   pages still use one tenantId.
 * - Estate is the ACMA read across tenants. Wholesale allocate writes SIMs into
 *   one chosen reseller after the tenant row is loaded again on the server.
 * - IDs from the client (customer, plan, pool, ICCID) are loaded again with that tenant_id.
 * - One email belongs to one tenant. Invites cannot attach someone to a second organisation.
 * - View-as only changes privileges for listed super admins; it does not change tenantId.
 */
import { getDB } from "@/lib/env";
import { portalTableHasColumn } from "@/lib/portal/d1-compat";
import { newId } from "@/lib/portal/ids";
import { isListedSuperAdmin } from "@/lib/portal/roles";

export type TenantRecord = {
  id: string;
  name: string;
  createdAt: string;
  active: boolean;
  /** Jasper Control Center Customer field bound to this reseller. */
  ccCustomer: string | null;
  ccCustomerBoundEmail: string | null;
  ccCustomerBoundAt: string | null;
  ccDefaultSkuId: string | null;
  ccDefaultPlatformPlanId: string | null;
};

export type PlatformTenant = TenantRecord & {
  simCount: number;
  customerCount: number;
  memberCount: number;
};

export async function membershipTenantId(email: string): Promise<string | null> {
  const row = await getDB()
    .prepare("SELECT tenant_id FROM tenant_members WHERE email = ?")
    .bind(email)
    .first<{ tenant_id: string }>();
  return row?.tenant_id ?? null;
}

/** Invite-only: listed super admin, or member of an active organisation. */
export async function canEmailSignIn(email: string): Promise<boolean> {
  if (await isListedSuperAdmin(email)) return true;
  const hasActive = await portalTableHasColumn("tenants", "active");
  const row = await getDB()
    .prepare(
      hasActive
        ? `SELECT m.tenant_id
           FROM tenant_members m
           JOIN tenants t ON t.id = m.tenant_id
           WHERE m.email = ? AND IFNULL(t.active, 1) = 1`
        : `SELECT m.tenant_id FROM tenant_members m WHERE m.email = ?`,
    )
    .bind(email)
    .first<{ tenant_id: string }>();
  return Boolean(row);
}

export async function loadTenant(id: string): Promise<TenantRecord | null> {
  const hasActive = await portalTableHasColumn("tenants", "active");
  const hasCcCustomer = await portalTableHasColumn("tenants", "cc_customer");
  const row = await getDB()
    .prepare(
      hasCcCustomer
        ? hasActive
          ? `SELECT id, name, created_at, IFNULL(active, 1) AS active,
                    cc_customer, cc_customer_bound_email, cc_customer_bound_at,
                    cc_default_sku_id, cc_default_platform_plan_id
             FROM tenants WHERE id = ?`
          : `SELECT id, name, created_at, 1 AS active,
                    cc_customer, cc_customer_bound_email, cc_customer_bound_at,
                    cc_default_sku_id, cc_default_platform_plan_id
             FROM tenants WHERE id = ?`
        : hasActive
          ? "SELECT id, name, created_at, IFNULL(active, 1) AS active FROM tenants WHERE id = ?"
          : "SELECT id, name, created_at, 1 AS active FROM tenants WHERE id = ?",
    )
    .bind(id)
    .first<{
      id: string;
      name: string;
      created_at: string;
      active: number;
      cc_customer?: string | null;
      cc_customer_bound_email?: string | null;
      cc_customer_bound_at?: string | null;
      cc_default_sku_id?: string | null;
      cc_default_platform_plan_id?: string | null;
    }>();
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    active: Boolean(row.active),
    ccCustomer: row.cc_customer?.trim() || null,
    ccCustomerBoundEmail: row.cc_customer_bound_email?.trim() || null,
    ccCustomerBoundAt: row.cc_customer_bound_at ?? null,
    ccDefaultSkuId: row.cc_default_sku_id ?? null,
    ccDefaultPlatformPlanId: row.cc_default_platform_plan_id ?? null,
  };
}

/** Prefer reseller_admin membership email for Jasper customer binding. */
export async function getResellerAdminEmail(tenantId: string): Promise<string | null> {
  const admin = await getDB()
    .prepare(
      `SELECT email FROM tenant_members
       WHERE tenant_id = ? AND role = 'reseller_admin'
       ORDER BY email COLLATE NOCASE
       LIMIT 1`,
    )
    .bind(tenantId)
    .first<{ email: string }>();
  if (admin?.email) return admin.email;
  const any = await getDB()
    .prepare(
      `SELECT email FROM tenant_members WHERE tenant_id = ? ORDER BY email COLLATE NOCASE LIMIT 1`,
    )
    .bind(tenantId)
    .first<{ email: string }>();
  return any?.email ?? null;
}

export async function findTenantByCcCustomer(ccCustomer: string): Promise<TenantRecord | null> {
  const customer = ccCustomer.trim();
  if (!customer) return null;
  const hasCc = await portalTableHasColumn("tenants", "cc_customer");
  if (!hasCc) return null;
  const row = await getDB()
    .prepare(
      `SELECT id FROM tenants
       WHERE UPPER(TRIM(IFNULL(cc_customer, ''))) = UPPER(TRIM(?))
       LIMIT 1`,
    )
    .bind(customer)
    .first<{ id: string }>();
  if (!row) return null;
  return loadTenant(row.id);
}

/**
 * Bind this reseller org to a Jasper Customer name + admin email (sell-stock handoff).
 * One Jasper customer may only belong to one reseller.
 */
export async function bindTenantCcCustomer(
  tenantId: string,
  ccCustomer: string,
  adminEmail: string,
  defaults?: { skuId?: string; platformPlanId?: string },
): Promise<void> {
  const customer = ccCustomer.trim();
  const email = adminEmail.trim().toLowerCase();
  if (!customer) throw new Error("Choose a Control Center customer name.");
  if (!email) throw new Error("This reseller has no admin email to bind.");

  const existing = await findTenantByCcCustomer(customer);
  if (existing && existing.id !== tenantId) {
    throw new Error(
      `Control Center customer “${customer}” is already bound to ${existing.name}.`,
    );
  }

  const tenant = await loadTenant(tenantId);
  if (!tenant) throw new Error("Organisation not found.");
  if (tenant.ccCustomer && tenant.ccCustomer.toLowerCase() !== customer.toLowerCase()) {
    throw new Error(
      `This reseller is already bound to Control Center customer “${tenant.ccCustomer}”. Re-bind is not supported.`,
    );
  }

  const now = new Date().toISOString();
  await getDB()
    .prepare(
      `UPDATE tenants
       SET cc_customer = ?,
           cc_customer_bound_email = ?,
           cc_customer_bound_at = COALESCE(cc_customer_bound_at, ?),
           cc_default_sku_id = COALESCE(?, cc_default_sku_id),
           cc_default_platform_plan_id = COALESCE(?, cc_default_platform_plan_id)
       WHERE id = ?`,
    )
    .bind(
      customer,
      email,
      now,
      defaults?.skuId?.trim() || null,
      defaults?.platformPlanId?.trim() || null,
      tenantId,
    )
    .run();
}

export type CcCustomerBinding = {
  tenantId: string;
  ccCustomer: string;
  skuId: string | null;
  platformPlanId: string | null;
};

export async function listCcCustomerBindings(): Promise<CcCustomerBinding[]> {
  const hasCc = await portalTableHasColumn("tenants", "cc_customer");
  if (!hasCc) return [];
  const rows = await getDB()
    .prepare(
      `SELECT id, cc_customer, cc_default_sku_id, cc_default_platform_plan_id
       FROM tenants
       WHERE IFNULL(TRIM(cc_customer), '') != ''`,
    )
    .all<{
      id: string;
      cc_customer: string;
      cc_default_sku_id: string | null;
      cc_default_platform_plan_id: string | null;
    }>();
  return (rows.results ?? []).map((row) => ({
    tenantId: row.id,
    ccCustomer: row.cc_customer.trim(),
    skuId: row.cc_default_sku_id,
    platformPlanId: row.cc_default_platform_plan_id,
  }));
}

export async function listTenantOptions(activeOnly = true): Promise<{ id: string; name: string }[]> {
  const hasActive = await portalTableHasColumn("tenants", "active");
  const rows = await getDB()
    .prepare(
      activeOnly && hasActive
        ? `SELECT id, name FROM tenants WHERE IFNULL(active, 1) = 1 ORDER BY name COLLATE NOCASE`
        : `SELECT id, name FROM tenants ORDER BY name COLLATE NOCASE`,
    )
    .all<{ id: string; name: string }>();
  return rows.results ?? [];
}

export async function listPlatformTenants(isSuperAdmin: boolean): Promise<PlatformTenant[]> {
  if (!isSuperAdmin) return [];
  const hasActive = await portalTableHasColumn("tenants", "active");
  const rows = await getDB()
    .prepare(
      hasActive
        ? `SELECT t.id, t.name, t.created_at, IFNULL(t.active, 1) AS active,
                  (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                  (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                  (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count
           FROM tenants t
           ORDER BY IFNULL(t.active, 1) DESC, t.name COLLATE NOCASE`
        : `SELECT t.id, t.name, t.created_at, 1 AS active,
                  (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                  (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                  (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count
           FROM tenants t
           ORDER BY t.name COLLATE NOCASE`,
    )
    .all<{
      id: string;
      name: string;
      created_at: string;
      active: number;
      sim_count: number;
      customer_count: number;
      member_count: number;
    }>();
  return (rows.results ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    createdAt: row.created_at,
    active: Boolean(row.active),
    ccCustomer: null,
    ccCustomerBoundEmail: null,
    ccCustomerBoundAt: null,
    ccDefaultSkuId: null,
    ccDefaultPlatformPlanId: null,
    simCount: row.sim_count,
    customerCount: row.customer_count,
    memberCount: row.member_count,
  }));
}

export type PlatformEstateCustomer = {
  id: string;
  name: string;
  createdAt: string;
  simCount: number;
  activeCount: number;
  plansSold: string[];
  wholesalePlans: string[];
};

export type PlatformEstateSim = {
  id: string;
  iccid: string;
  formFactor: string;
  state: string;
  customerName: string | null;
  planName: string | null;
  poolName: string | null;
  wholesalePlan: string | null;
  platformPlanName: string | null;
  ccStatus: string | null;
};

export type PlatformEstateWarehouse = {
  count: number;
  plans: { plan: string; count: number }[];
};

export type PlatformEstateTenant = {
  id: string;
  name: string;
  createdAt: string;
  members: { email: string; role: string }[];
  customers: PlatformEstateCustomer[];
  sims: PlatformEstateSim[];
  warehouse: PlatformEstateWarehouse;
  simCount: number;
  activeCount: number;
  customerCount: number;
};

export type PlatformEstate = {
  tenants: PlatformEstateTenant[];
  totals: { orgs: number; sims: number; active: number; customers: number };
};

/** Bird’s-eye Estate row — no SIM dump. */
export type PlatformEstateIndexRow = {
  id: string;
  name: string;
  active: boolean;
  ccCustomer: string | null;
  customerCount: number;
  simCount: number;
  activeSimCount: number;
  memberCount: number;
  unassignedSimCount: number;
};

export type PlatformEstateIndex = {
  tenants: PlatformEstateIndexRow[];
  totals: { orgs: number; sims: number; active: number; customers: number };
};

const EMPTY_ESTATE: PlatformEstate = {
  tenants: [],
  totals: { orgs: 0, sims: 0, active: 0, customers: 0 },
};

const EMPTY_ESTATE_INDEX: PlatformEstateIndex = {
  tenants: [],
  totals: { orgs: 0, sims: 0, active: 0, customers: 0 },
};

export function excludeHomeTenant<T extends { id: string }>(rows: T[], homeTenantId: string): T[] {
  return rows.filter((row) => row.id !== homeTenantId);
}

/** Compact org index for Estate (scales to many resellers). */
export async function listPlatformEstateIndex(
  actor: { isSuperAdmin: boolean; role: string; homeTenantId?: string },
  query = "",
): Promise<PlatformEstateIndex> {
  if (!actor.isSuperAdmin || actor.role !== "super_admin") return EMPTY_ESTATE_INDEX;

  const db = getDB();
  const hasActive = await portalTableHasColumn("tenants", "active");
  const hasCc = await portalTableHasColumn("tenants", "cc_customer");
  const rows = await db
    .prepare(
      hasCc
        ? hasActive
          ? `SELECT t.id, t.name, IFNULL(t.active, 1) AS active, t.cc_customer,
                    (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.state = 'Active') AS active_sim_count,
                    (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.customer_id IS NULL) AS unassigned_sim_count
             FROM tenants t
             ORDER BY IFNULL(t.active, 1) DESC, t.name COLLATE NOCASE`
          : `SELECT t.id, t.name, 1 AS active, t.cc_customer,
                    (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.state = 'Active') AS active_sim_count,
                    (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.customer_id IS NULL) AS unassigned_sim_count
             FROM tenants t
             ORDER BY t.name COLLATE NOCASE`
        : hasActive
          ? `SELECT t.id, t.name, IFNULL(t.active, 1) AS active, NULL AS cc_customer,
                    (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.state = 'Active') AS active_sim_count,
                    (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.customer_id IS NULL) AS unassigned_sim_count
             FROM tenants t
             ORDER BY IFNULL(t.active, 1) DESC, t.name COLLATE NOCASE`
          : `SELECT t.id, t.name, 1 AS active, NULL AS cc_customer,
                    (SELECT COUNT(*) FROM customers c WHERE c.tenant_id = t.id) AS customer_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id) AS sim_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.state = 'Active') AS active_sim_count,
                    (SELECT COUNT(*) FROM tenant_members m WHERE m.tenant_id = t.id) AS member_count,
                    (SELECT COUNT(*) FROM sims s WHERE s.tenant_id = t.id AND s.customer_id IS NULL) AS unassigned_sim_count
             FROM tenants t
             ORDER BY t.name COLLATE NOCASE`,
    )
    .all<{
      id: string;
      name: string;
      active: number;
      cc_customer: string | null;
      customer_count: number;
      sim_count: number;
      active_sim_count: number;
      member_count: number;
      unassigned_sim_count: number;
    }>();

  const memberRows = await db
    .prepare("SELECT email, tenant_id FROM tenant_members")
    .all<{ email: string; tenant_id: string }>();
  const membersByTenant = new Map<string, string[]>();
  for (const row of memberRows.results ?? []) {
    const list = membersByTenant.get(row.tenant_id) ?? [];
    list.push(row.email.toLowerCase());
    membersByTenant.set(row.tenant_id, list);
  }

  let tenants: PlatformEstateIndexRow[] = (rows.results ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    active: Boolean(row.active),
    ccCustomer: row.cc_customer?.trim() || null,
    customerCount: row.customer_count,
    simCount: row.sim_count,
    activeSimCount: row.active_sim_count,
    memberCount: row.member_count,
    unassignedSimCount: row.unassigned_sim_count,
  }));

  if (actor.homeTenantId) {
    tenants = tenants.filter((tenant) => tenant.id !== actor.homeTenantId);
  }

  const q = query.trim().toLowerCase();
  const iccidQ = q.replace(/\s/g, "");
  if (q) {
    const iccidHits = iccidQ
      ? await db
          .prepare(
            `SELECT DISTINCT tenant_id FROM sims
             WHERE REPLACE(LOWER(iccid), ' ', '') LIKE ?`,
          )
          .bind(`%${iccidQ}%`)
          .all<{ tenant_id: string }>()
      : { results: [] as { tenant_id: string }[] };
    const hitIds = new Set((iccidHits.results ?? []).map((row) => row.tenant_id));
    tenants = tenants.filter((tenant) => {
      if (tenant.name.toLowerCase().includes(q)) return true;
      if (tenant.ccCustomer?.toLowerCase().includes(q)) return true;
      if ((membersByTenant.get(tenant.id) ?? []).some((email) => email.includes(q))) return true;
      if (hitIds.has(tenant.id)) return true;
      return false;
    });
  }

  return {
    tenants,
    totals: {
      orgs: tenants.length,
      sims: tenants.reduce((sum, row) => sum + row.simCount, 0),
      active: tenants.reduce((sum, row) => sum + row.activeSimCount, 0),
      customers: tenants.reduce((sum, row) => sum + row.customerCount, 0),
    },
  };
}

export async function getPlatformEstateTenant(
  actor: { isSuperAdmin: boolean; role: string; homeTenantId?: string },
  tenantId: string,
): Promise<PlatformEstateTenant | null> {
  if (!actor.isSuperAdmin || actor.role !== "super_admin") return null;
  if (actor.homeTenantId && tenantId === actor.homeTenantId) return null;

  const db = getDB();
  const tenant = await db
    .prepare("SELECT id, name, created_at FROM tenants WHERE id = ?")
    .bind(tenantId)
    .first<{ id: string; name: string; created_at: string }>();
  if (!tenant) return null;

  const [memberRows, customerRows, simRows] = await Promise.all([
    db
      .prepare("SELECT email, role FROM tenant_members WHERE tenant_id = ? ORDER BY email")
      .bind(tenantId)
      .all<{ email: string; role: string }>(),
    db
      .prepare("SELECT id, name, created_at FROM customers WHERE tenant_id = ? ORDER BY name")
      .bind(tenantId)
      .all<{ id: string; name: string; created_at: string }>(),
    db
      .prepare(
        `SELECT s.id, s.iccid, s.form_factor, s.state, s.customer_id, s.wholesale_plan,
                c.name as customer_name, p.name as plan_name, pl.name as pool_name, pp.name as platform_plan_name,
                cc.status as cc_status
         FROM sims s
         LEFT JOIN customers c ON c.id = s.customer_id
         LEFT JOIN plans p ON p.id = s.plan_id
         LEFT JOIN pools pl ON pl.id = s.pool_id
         LEFT JOIN platform_plans pp ON pp.id = s.platform_plan_id
         LEFT JOIN cc_devices cc ON cc.iccid = s.iccid
         WHERE s.tenant_id = ?
         ORDER BY s.iccid ASC
         LIMIT 5000`,
      )
      .bind(tenantId)
      .all<{
        id: string;
        iccid: string;
        form_factor: string;
        state: string;
        customer_id: string | null;
        wholesale_plan: string | null;
        customer_name: string | null;
        plan_name: string | null;
        pool_name: string | null;
        platform_plan_name: string | null;
        cc_status: string | null;
      }>(),
  ]);

  const soldByCustomer = new Map<
    string,
    { simCount: number; activeCount: number; plans: Set<string>; wholesale: Set<string> }
  >();
  const sims: PlatformEstateSim[] = [];
  for (const row of simRows.results ?? []) {
    sims.push({
      id: row.id,
      iccid: row.iccid,
      formFactor: row.form_factor,
      state: row.state,
      customerName: row.customer_name,
      planName: row.plan_name,
      poolName: row.pool_name,
      wholesalePlan: row.wholesale_plan,
      platformPlanName: row.platform_plan_name,
      ccStatus: row.cc_status,
    });
    if (row.customer_id) {
      const sold = soldByCustomer.get(row.customer_id) ?? {
        simCount: 0,
        activeCount: 0,
        plans: new Set<string>(),
        wholesale: new Set<string>(),
      };
      sold.simCount += 1;
      if (row.state === "Active") sold.activeCount += 1;
      if (row.plan_name) sold.plans.add(row.plan_name);
      if (row.platform_plan_name) sold.wholesale.add(row.platform_plan_name);
      soldByCustomer.set(row.customer_id, sold);
    }
  }

  const customers: PlatformEstateCustomer[] = (customerRows.results ?? []).map((row) => {
    const sold = soldByCustomer.get(row.id);
    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      simCount: sold?.simCount ?? 0,
      activeCount: sold?.activeCount ?? 0,
      plansSold: sold ? [...sold.plans] : [],
      wholesalePlans: sold ? [...sold.wholesale] : [],
    };
  });

  const unassigned = sims.filter((sim) => !sim.customerName);
  const unassignedPlans = new Map<string, number>();
  for (const sim of unassigned) {
    const key = sim.platformPlanName ?? sim.wholesalePlan ?? "Unmapped";
    unassignedPlans.set(key, (unassignedPlans.get(key) ?? 0) + 1);
  }

  return {
    id: tenant.id,
    name: tenant.name,
    createdAt: tenant.created_at,
    members: (memberRows.results ?? []).map((row) => ({ email: row.email, role: row.role })),
    customers,
    sims,
    warehouse: {
      count: unassigned.length,
      plans: [...unassignedPlans.entries()].map(([plan, count]) => ({ plan, count })),
    },
    simCount: sims.length,
    activeCount: sims.filter((sim) => sim.state === "Active").length,
    customerCount: customers.length,
  };
}

export async function listPlatformEstate(
  actor: { isSuperAdmin: boolean; role: string; homeTenantId?: string },
  query = "",
): Promise<PlatformEstate> {
  if (!actor.isSuperAdmin || actor.role !== "super_admin") return EMPTY_ESTATE;

  const db = getDB();
  const [tenantRows, memberRows, customerRows, simRows] = await Promise.all([
    db.prepare("SELECT id, name, created_at FROM tenants ORDER BY name COLLATE NOCASE").all<{
      id: string;
      name: string;
      created_at: string;
    }>(),
    db.prepare("SELECT email, tenant_id, role FROM tenant_members ORDER BY email").all<{
      email: string;
      tenant_id: string;
      role: string;
    }>(),
    db.prepare("SELECT id, tenant_id, name, created_at FROM customers ORDER BY name").all<{
      id: string;
      tenant_id: string;
      name: string;
      created_at: string;
    }>(),
    db
      .prepare(
        `SELECT s.id, s.tenant_id, s.iccid, s.form_factor, s.state, s.customer_id, s.wholesale_plan,
                c.name as customer_name, p.name as plan_name, pl.name as pool_name, pp.name as platform_plan_name,
                cc.status as cc_status
         FROM sims s
         LEFT JOIN customers c ON c.id = s.customer_id
         LEFT JOIN plans p ON p.id = s.plan_id
         LEFT JOIN pools pl ON pl.id = s.pool_id
         LEFT JOIN platform_plans pp ON pp.id = s.platform_plan_id
         LEFT JOIN cc_devices cc ON cc.iccid = s.iccid
         ORDER BY s.iccid ASC
         LIMIT 2000`,
      )
      .all<{
        id: string;
        tenant_id: string;
        iccid: string;
        form_factor: string;
        state: string;
        customer_id: string | null;
        wholesale_plan: string | null;
        customer_name: string | null;
        plan_name: string | null;
        pool_name: string | null;
        platform_plan_name: string | null;
        cc_status: string | null;
      }>(),
  ]);

  const membersByTenant = new Map<string, { email: string; role: string }[]>();
  for (const row of memberRows.results ?? []) {
    const list = membersByTenant.get(row.tenant_id) ?? [];
    list.push({ email: row.email, role: row.role });
    membersByTenant.set(row.tenant_id, list);
  }

  const customersByTenant = new Map<string, PlatformEstateCustomer[]>();
  for (const row of customerRows.results ?? []) {
    const list = customersByTenant.get(row.tenant_id) ?? [];
    list.push({
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      simCount: 0,
      activeCount: 0,
      plansSold: [],
      wholesalePlans: [],
    });
    customersByTenant.set(row.tenant_id, list);
  }

  const simsByTenant = new Map<string, PlatformEstateSim[]>();
  const soldByCustomer = new Map<string, { simCount: number; activeCount: number; plans: Set<string>; wholesale: Set<string> }>();
  for (const row of simRows.results ?? []) {
    const list = simsByTenant.get(row.tenant_id) ?? [];
    list.push({
      id: row.id,
      iccid: row.iccid,
      formFactor: row.form_factor,
      state: row.state,
      customerName: row.customer_name,
      planName: row.plan_name,
      poolName: row.pool_name,
      wholesalePlan: row.wholesale_plan,
      platformPlanName: row.platform_plan_name,
      ccStatus: row.cc_status,
    });
    simsByTenant.set(row.tenant_id, list);
    if (row.customer_id) {
      const sold = soldByCustomer.get(row.customer_id) ?? {
        simCount: 0,
        activeCount: 0,
        plans: new Set<string>(),
        wholesale: new Set<string>(),
      };
      sold.simCount += 1;
      if (row.state === "Active") sold.activeCount += 1;
      if (row.plan_name) sold.plans.add(row.plan_name);
      if (row.platform_plan_name) sold.wholesale.add(row.platform_plan_name);
      soldByCustomer.set(row.customer_id, sold);
    }
  }

  const q = query.trim().toLowerCase();
  const iccidQ = q.replace(/\s/g, "");
  const tenants = (tenantRows.results ?? []).map((row) => {
    const customers = (customersByTenant.get(row.id) ?? []).map((customer) => {
      const sold = soldByCustomer.get(customer.id);
      return {
        ...customer,
        simCount: sold?.simCount ?? 0,
        activeCount: sold?.activeCount ?? 0,
        plansSold: sold ? [...sold.plans] : [],
        wholesalePlans: sold ? [...sold.wholesale] : [],
      };
    });
    const sims = simsByTenant.get(row.id) ?? [];
    const warehouseSims = sims.filter((sim) => !sim.customerName);
    const warehousePlans = new Map<string, number>();
    for (const sim of warehouseSims) {
      const key = sim.platformPlanName ?? sim.wholesalePlan ?? "Unmapped";
      warehousePlans.set(key, (warehousePlans.get(key) ?? 0) + 1);
    }
    return {
      id: row.id,
      name: row.name,
      createdAt: row.created_at,
      members: membersByTenant.get(row.id) ?? [],
      customers,
      sims,
      warehouse: {
        count: warehouseSims.length,
        plans: [...warehousePlans.entries()].map(([plan, count]) => ({ plan, count })),
      },
      simCount: sims.length,
      activeCount: sims.filter((sim) => sim.state === "Active").length,
      customerCount: customers.length,
    };
  });

  const resellers = actor.homeTenantId ? tenants.filter((tenant) => tenant.id !== actor.homeTenantId) : tenants;

  const filtered = q
    ? resellers.filter((tenant) => {
        if (tenant.name.toLowerCase().includes(q)) return true;
        if (tenant.members.some((member) => member.email.toLowerCase().includes(q))) return true;
        if (
          tenant.customers.some(
            (customer) =>
              customer.name.toLowerCase().includes(q) ||
              customer.plansSold.some((plan) => plan.toLowerCase().includes(q)),
          )
        ) {
          return true;
        }
        if (tenant.sims.some((sim) => sim.iccid.toLowerCase().replace(/\s/g, "").includes(iccidQ))) return true;
        return false;
      })
    : resellers;

  const visible = q
    ? filtered.map((tenant) => {
        if (tenant.name.toLowerCase().includes(q) || tenant.members.some((member) => member.email.toLowerCase().includes(q))) {
          return tenant;
        }
        return {
          ...tenant,
          customers: tenant.customers.filter(
            (customer) =>
              customer.name.toLowerCase().includes(q) ||
              customer.plansSold.some((plan) => plan.toLowerCase().includes(q)),
          ),
          sims: tenant.sims.filter(
            (sim) =>
              sim.iccid.toLowerCase().replace(/\s/g, "").includes(iccidQ) ||
              (sim.customerName ?? "").toLowerCase().includes(q),
          ),
        };
      })
    : filtered;

  return {
    tenants: visible,
    totals: {
      orgs: resellers.length,
      sims: resellers.reduce((sum, tenant) => sum + tenant.simCount, 0),
      active: resellers.reduce((sum, tenant) => sum + tenant.activeCount, 0),
      customers: resellers.reduce((sum, tenant) => sum + tenant.customerCount, 0),
    },
  };
}

/** Organisation name is unique across the portal (case-insensitive). */
export async function assertUniqueOrganisationName(
  name: string,
  excludeTenantId?: string,
): Promise<string> {
  const trimmed = name.trim();
  if (trimmed.length < 2) throw new Error("Enter an organisation name.");
  const row = excludeTenantId
    ? await getDB()
        .prepare(
          `SELECT id FROM tenants
           WHERE name = ? COLLATE NOCASE AND id != ?
           LIMIT 1`,
        )
        .bind(trimmed, excludeTenantId)
        .first<{ id: string }>()
    : await getDB()
        .prepare(
          `SELECT id FROM tenants
           WHERE name = ? COLLATE NOCASE
           LIMIT 1`,
        )
        .bind(trimmed)
        .first<{ id: string }>();
  if (row) throw new Error("That organisation name is already in use.");
  return trimmed;
}

export async function createResellerOrganisation(name: string): Promise<TenantRecord> {
  const trimmed = await assertUniqueOrganisationName(name);
  const id = newId("ten");
  const createdAt = new Date().toISOString();
  await getDB()
    .prepare("INSERT INTO tenants (id, name, created_at, active) VALUES (?, ?, ?, 1)")
    .bind(id, trimmed, createdAt)
    .run();
  return {
    id,
    name: trimmed,
    createdAt,
    active: true,
    ccCustomer: null,
    ccCustomerBoundEmail: null,
    ccCustomerBoundAt: null,
    ccDefaultSkuId: null,
    ccDefaultPlatformPlanId: null,
  };
}

export async function renameResellerOrganisation(
  tenantId: string,
  name: string,
  homeTenantId: string,
): Promise<TenantRecord> {
  if (tenantId === homeTenantId) {
    throw new Error("ATN Platform cannot be renamed here.");
  }
  const trimmed = await assertUniqueOrganisationName(name, tenantId);
  const existing = await loadTenant(tenantId);
  if (!existing) throw new Error("Organisation not found.");
  await getDB().prepare("UPDATE tenants SET name = ? WHERE id = ?").bind(trimmed, tenantId).run();
  return { ...existing, name: trimmed };
}

export async function setTenantActive(
  tenantId: string,
  active: boolean,
  homeTenantId: string,
): Promise<TenantRecord> {
  if (tenantId === homeTenantId) {
    throw new Error("ATN Platform cannot be deactivated.");
  }
  const existing = await loadTenant(tenantId);
  if (!existing) throw new Error("Organisation not found.");
  await getDB()
    .prepare("UPDATE tenants SET active = ? WHERE id = ?")
    .bind(active ? 1 : 0, tenantId)
    .run();
  return { ...existing, active };
}

/**
 * Permanent removal. Org must already be deactivated. Cascades portal data for that tenant.
 * Does not touch the Control Center device copy (cc_devices).
 */
export async function deleteResellerOrganisation(
  tenantId: string,
  homeTenantId: string,
  confirmName: string,
): Promise<{ id: string; name: string }> {
  if (tenantId === homeTenantId) {
    throw new Error("ATN Platform cannot be deleted.");
  }
  const existing = await loadTenant(tenantId);
  if (!existing) throw new Error("Organisation not found.");
  if (existing.active) {
    throw new Error("Deactivate the organisation first, then delete.");
  }
  if (confirmName.trim() !== existing.name) {
    throw new Error("Type the organisation name exactly to confirm deletion.");
  }

  const db = getDB();
  const id = existing.id;
  try {
    const { deleteContractDocument } = await import("@/lib/portal/contract-documents");
    await deleteContractDocument(id);
  } catch {
    // R2 may be unavailable; D1 cleanup below still runs.
  }
  // Order: dependents that reference other tenant rows, then membership, then tenant.
  const statements = [
    db.prepare("DELETE FROM sims WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM orders WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM pools WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM pool_modem_topups WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM plans WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM customers WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM cc_jobs WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM audit_events WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM usage_daily WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM invites WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM tenant_plan_assignments WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM tenant_sku_assignments WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM sim_rate_plan_changes WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM sim_imei_changes WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM sim_platform_plan_daily WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM sim_lifecycle_requests WHERE tenant_id = ?").bind(id),
    // Bulk job items have no tenant_id; delete via jobs for this org first.
    db.prepare(
      `DELETE FROM sim_bulk_job_items
       WHERE job_id IN (SELECT id FROM sim_bulk_jobs WHERE tenant_id = ?)`,
    ).bind(id),
    db.prepare("DELETE FROM sim_bulk_jobs WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM alert_settings WHERE scope_id = ?").bind(id),
    db.prepare("DELETE FROM tenant_contract_documents WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM tenant_api_keys WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM tenant_members WHERE tenant_id = ?").bind(id),
    db.prepare("DELETE FROM tenants WHERE id = ?").bind(id),
  ];
  await db.batch(statements);
  return { id: existing.id, name: existing.name };
}

export async function requireOwned<T extends { id: string }>(
  table: "customers" | "plans" | "pools",
  id: string,
  tenantId: string,
): Promise<T> {
  const row = await getDB()
    .prepare(`SELECT * FROM ${table} WHERE id = ? AND tenant_id = ?`)
    .bind(id, tenantId)
    .first<T>();
  if (!row) throw new Error("That record is not in this organisation.");
  return row;
}
