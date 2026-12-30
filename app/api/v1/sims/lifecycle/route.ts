import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { applyLifecycle } from "@/lib/portal/repo";

export function OPTIONS() {
  return partnerOptions();
}

export async function POST(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  try {
    const body = (await request.json()) as { iccid?: string; action?: string; status?: string };
    const state = await applyLifecycle(ctx.tenantId, ctx.actorEmail, {
      iccid: body.iccid ?? "",
      action: body.action,
      status: body.status,
    });
    return partnerJson({ success: true, state });
  } catch (err) {
    return partnerJson({ error: err instanceof Error ? err.message : "Lifecycle failed." }, 400);
  }
}
