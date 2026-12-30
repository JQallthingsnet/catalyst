import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { listSimModemUsage } from "@/lib/portal/sim-usage";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const url = new URL(request.url);
  const usage = await listSimModemUsage({
    basis: "modem",
    tenantId: ctx.tenantId,
    q: url.searchParams.get("q") ?? "",
    limit: Number.parseInt(url.searchParams.get("limit") ?? "500", 10) || 500,
  });
  return partnerJson({
    usage: usage.map((row) => ({
      iccid: row.iccid,
      customer: row.customer,
      resellerPlan: row.modemId,
      ctdMb: row.ctdUsageMb,
      allowanceMb: row.allowanceMb,
      pct: row.pct,
      status: row.status,
    })),
  });
}
