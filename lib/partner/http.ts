import { NextResponse } from "next/server";
import { authenticateApiKey, type TenantApiKey } from "@/lib/portal/api-keys";
import { ensurePortalSchema } from "@/lib/portal/schema";

export type PartnerContext = {
  tenantId: string;
  tenantName: string;
  key: TenantApiKey;
  actorEmail: string;
};

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

export function partnerJson(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status, headers: CORS_HEADERS });
}

export function partnerOptions(): NextResponse {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export function isPartnerResponse(value: PartnerContext | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export async function requirePartnerApi(request: Request): Promise<PartnerContext | NextResponse> {
  await ensurePortalSchema();
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  if (!match) {
    return partnerJson({ error: "API key required. Send Authorization: Bearer <key>." }, 401);
  }
  const auth = await authenticateApiKey(match[1]);
  if (!auth) {
    return partnerJson({ error: "Invalid or revoked API key." }, 401);
  }
  return {
    tenantId: auth.tenantId,
    tenantName: auth.tenantName,
    key: auth.key,
    actorEmail: `api:${auth.key.keyPrefix}`,
  };
}
