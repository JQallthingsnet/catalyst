import Link from "next/link";
import { SkuLifecycle } from "@/components/portal/sku-lifecycle";
import { SkuWizard } from "@/components/portal/sku-wizard";
import { requirePrivilege } from "@/lib/portal/guard";
import { getSimSku } from "@/lib/portal/skus";
import { notFound } from "next/navigation";

export default async function EditSkuPage({
  params,
  searchParams,
}: {
  params: { id: string } | Promise<{ id: string }>;
  searchParams?: { from?: string; org?: string } | Promise<{ from?: string; org?: string }>;
}) {
  await requirePrivilege("platform.catalogue");
  const { id } = await Promise.resolve(params);
  const query = await Promise.resolve(searchParams ?? {});
  const orgId = query.org?.trim() ?? "";
  const fromContract = query.from === "contract";
  const contractQuery = fromContract
    ? `?from=contract${orgId ? `&org=${encodeURIComponent(orgId)}` : ""}`
    : "";
  const sku = await getSimSku(id);
  if (!sku) notFound();

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link
            href={`/dashboard/catalogue${contractQuery}`}
            className="text-sm text-quiet hover:text-accent"
          >
            ← Catalogue
          </Link>
          <p className={`mt-3 text-sm ${sku.active ? "text-ok" : "text-danger"}`}>
            {sku.active ? "Active" : "Deactivated"}
          </p>
        </div>
        <SkuLifecycle skuId={sku.id} name={sku.name} active={sku.active} orderCount={sku.orderCount} />
      </div>
      <div className="mt-4">
        <SkuWizard sku={sku} returnTo={`/dashboard/catalogue${contractQuery}`} />
      </div>
    </div>
  );
}
