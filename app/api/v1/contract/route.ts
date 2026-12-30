import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { listResellerContract } from "@/lib/portal/platform-plans";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const plans = await listResellerContract(ctx.tenantId);
  return partnerJson({
    plans: plans.map((plan) => ({
      id: plan.platformPlanId,
      name: plan.remarks,
      dataMb: plan.allowanceMb,
      sms: plan.allowanceSms,
      voiceMin: plan.allowanceVoiceMin,
      isDefault: plan.isDefault,
      simCount: plan.simCount,
    })),
  });
}
