import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { listCustomers, listSims } from "@/lib/portal/repo";
import { normalizeSimsListFilter } from "@/lib/portal/sim-filter";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const url = new URL(request.url);
  const customerId = url.searchParams.get("customerId")?.trim() ?? "";
  let customerName = url.searchParams.get("customer") ?? "";
  if (customerId) {
    const match = (await listCustomers(ctx.tenantId)).find((row) => row.id === customerId);
    customerName = match?.name ?? "__none__";
  }
  const filter = normalizeSimsListFilter({
    q: url.searchParams.get("q") ?? "",
    customer: customerName,
    iccid: url.searchParams.get("iccid") ?? "",
    state: url.searchParams.get("state") ?? "",
    plan: url.searchParams.get("plan") ?? "",
  });
  const limit = Number.parseInt(url.searchParams.get("limit") ?? "200", 10);
  const sims = await listSims(ctx.tenantId, filter, Number.isFinite(limit) ? limit : 200);
  return partnerJson({
    sims: sims.map((sim) => ({
      iccid: sim.iccid,
      state: sim.state,
      formFactor: sim.formFactor,
      customerId: sim.customerId,
      customerName: sim.customerName,
      retailPlanId: sim.planId,
      retailPlanName: sim.planName,
      resellerPlanId: sim.platformPlanId,
      resellerPlanName: sim.platformPlanName,
      imsi: sim.imsi,
      msisdn: sim.msisdn,
      ctdMb: sim.currentVolumeMb,
      status: sim.ccStatus,
    })),
  });
}
