import { isPartnerResponse, partnerJson, partnerOptions, requirePartnerApi } from "@/lib/partner/http";
import { createCustomer, listCustomersWithSimCount } from "@/lib/portal/repo";

export function OPTIONS() {
  return partnerOptions();
}

export async function GET(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  const customers = await listCustomersWithSimCount(ctx.tenantId);
  return partnerJson({ customers });
}

export async function POST(request: Request) {
  const ctx = await requirePartnerApi(request);
  if (isPartnerResponse(ctx)) return ctx;
  try {
    const body = (await request.json()) as { name?: string };
    if (!body.name?.trim()) return partnerJson({ error: "Customer name is required." }, 400);
    const customer = await createCustomer(ctx.tenantId, ctx.actorEmail, body.name.trim());
    return partnerJson({ customer });
  } catch (err) {
    return partnerJson({ error: err instanceof Error ? err.message : "Could not create customer." }, 400);
  }
}
