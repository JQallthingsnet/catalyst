import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { listResellerSkus } from "@/lib/portal/skus";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const skus = await listResellerSkus(ctx.tenantId);
  return partnerJson({
    catalogue: skus.map((sku) => ({
      id: sku.skuId,
      name: sku.name,
      formFactor: sku.formFactor,
      tech: sku.tech,
      region: sku.region,
      active: sku.active,
    })),
  });
}
