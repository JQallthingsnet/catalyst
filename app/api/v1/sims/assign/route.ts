import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { assignSims } from "@/lib/portal/repo";

export function OPTIONS() {
  return partnerOptions();
}

export async function POST(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  try {
    const body = (await request.json()) as {
      customerId?: string;
      retailPlanId?: string;
      iccids?: string[];
    };
    const result = await assignSims(ctx.tenantId, ctx.actorEmail, {
      customerId: body.customerId ?? "",
      planId: body.retailPlanId ?? "",
      iccids: body.iccids ?? [],
    });
    return partnerJson({ success: true, ...result });
  } catch (err) {
    return partnerJson({ error: err instanceof Error ? err.message : "Assign failed." }, 400);
  }
}
