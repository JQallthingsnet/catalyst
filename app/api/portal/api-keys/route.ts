import { NextResponse } from "next/server";
import { denyUnless, isResponse, requirePortalApi } from "@/lib/portal/api";
import { createTenantApiKey, listTenantApiKeys, revokeTenantApiKey } from "@/lib/portal/api-keys";
import { ensurePortalSchema } from "@/lib/portal/schema";

export async function GET() {
  const ctx = await requirePortalApi();
  if (isResponse(ctx)) return ctx;
  const denied = denyUnless(ctx, "settings");
  if (denied) return denied;
  await ensurePortalSchema();
  const keys = await listTenantApiKeys(ctx.tenantId);
  return NextResponse.json({ keys });
}

export async function POST(request: Request) {
  const ctx = await requirePortalApi();
  if (isResponse(ctx)) return ctx;
  const denied = denyUnless(ctx, "settings");
  if (denied) return denied;
  await ensurePortalSchema();
  try {
    const body = (await request.json()) as { name?: string; id?: string; action?: string };
    if (body.action === "revoke") {
      if (!body.id?.trim()) return NextResponse.json({ error: "API key id is required." }, { status: 400 });
      const key = await revokeTenantApiKey(ctx.tenantId, ctx.email, body.id.trim());
      return NextResponse.json({ success: true, key });
    }
    const created = await createTenantApiKey(ctx.tenantId, ctx.email, body.name ?? "");
    return NextResponse.json({ success: true, key: created });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save API key." },
      { status: 400 },
    );
  }
}
