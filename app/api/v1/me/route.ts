import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  return partnerJson({
    organisation: { id: ctx.tenantId, name: ctx.tenantName },
    key: { id: ctx.key.id, name: ctx.key.name, prefix: ctx.key.keyPrefix },
  });
}
