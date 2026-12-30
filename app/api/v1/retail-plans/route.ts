import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { createPlan, listPlans } from "@/lib/portal/repo";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const plans = await listPlans(ctx.tenantId);
  return partnerJson({
    retailPlans: plans.map((plan) => ({
      id: plan.id,
      name: plan.name,
      inclusiveMb: plan.inclusiveMb,
      pricePerSim: plan.pricePerSim,
      resellerPlanId: plan.platformPlanId,
      resellerPlanName: plan.platformPlanName,
    })),
  });
}

export async function POST(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  try {
    const body = (await request.json()) as {
      name?: string;
      resellerPlanId?: string;
      inclusiveMb?: number;
      pricePerSim?: number;
    };
    const plan = await createPlan(ctx.tenantId, ctx.actorEmail, {
      name: body.name ?? "",
      platformPlanId: body.resellerPlanId ?? "",
      inclusiveMb: Number(body.inclusiveMb),
      pricePerSim: Number(body.pricePerSim),
    });
    return partnerJson({
      retailPlan: {
        id: plan.id,
        name: plan.name,
        inclusiveMb: plan.inclusiveMb,
        pricePerSim: plan.pricePerSim,
        resellerPlanId: plan.platformPlanId,
        resellerPlanName: plan.platformPlanName,
      },
    });
  } catch (err) {
    return partnerJson({ error: err instanceof Error ? err.message : "Could not create retail plan." }, 400);
  }
}
