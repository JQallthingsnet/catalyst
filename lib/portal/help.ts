import type { PortalRole } from "@/lib/portal/role-model";
import adminManual from "@/docs/super-admin-operation-manual.md?raw";
import resellerRunbook from "@/docs/reseller-onboarding-runbook.md?raw";

export type HelpDocId = "admin" | "reseller";

export type HelpDoc = {
  id: HelpDocId;
  title: string;
  summary: string;
  source: string;
};

const DOCS: Record<HelpDocId, HelpDoc> = {
  admin: {
    id: "admin",
    title: "Super admin operation manual",
    summary: "Day-to-day ATN operations with portal screenshots: Contract, Sell stock, Sync, orders, invoices, and support.",
    source: adminManual,
  },
  reseller: {
    id: "reseller",
    title: "Reseller onboarding runbook",
    summary: "First-login steps for a reseller admin, with portal screenshots: Contract, retail plans, SIMs, API keys, and go-live.",
    source: resellerRunbook,
  },
};

export function defaultHelpDocId(role: PortalRole): HelpDocId {
  return role === "super_admin" ? "admin" : "reseller";
}

export function helpDocsForRole(role: PortalRole): HelpDoc[] {
  if (role === "super_admin") return [DOCS.admin, DOCS.reseller];
  return [DOCS.reseller];
}

export function resolveHelpDoc(role: PortalRole, requested?: string | null): HelpDoc {
  const allowed = helpDocsForRole(role);
  const match = allowed.find((doc) => doc.id === requested);
  return match ?? allowed[0] ?? DOCS[defaultHelpDocId(role)];
}

export function rewriteHelpLinks(source: string, role: PortalRole): string {
  const rewritten = source
    .replaceAll("](./reseller-onboarding-runbook.md)", "](/dashboard/help?doc=reseller)")
    .replaceAll("](./super-admin-operation-manual.md)", "](/dashboard/help?doc=admin)")
    .replaceAll("[reseller-onboarding-runbook.md]", "[Reseller onboarding runbook]")
    .replaceAll("[super-admin-operation-manual.md]", "[Super admin operation manual]");
  if (role === "super_admin") return rewritten;
  return rewritten.replaceAll(
    "ATN Super admin setup is in [Super admin operation manual](/dashboard/help?doc=admin).",
    "ATN completes Super admin setup for your organisation.",
  );
}
