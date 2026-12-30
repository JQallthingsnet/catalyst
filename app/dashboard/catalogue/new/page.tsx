import Link from "next/link";
import { SkuWizard } from "@/components/portal/sku-wizard";
import { requirePrivilege } from "@/lib/portal/guard";

export default async function NewSkuPage({
  searchParams,
}: {
  searchParams?: { from?: string; org?: string } | Promise<{ from?: string; org?: string }>;
}) {
  await requirePrivilege("platform.catalogue");
  const params = await Promise.resolve(searchParams ?? {});
  const orgId = params.org?.trim() ?? "";
  const fromContract = params.from === "contract";
  const contractQuery = fromContract
    ? `?from=contract${orgId ? `&org=${encodeURIComponent(orgId)}` : ""}`
    : "";
  return (
    <div>
      <Link
        href={`/dashboard/catalogue${contractQuery}`}
        className="text-sm text-quiet hover:text-accent"
      >
        ← Catalogue
      </Link>
      <div className="mt-4">
        <SkuWizard returnTo={`/dashboard/catalogue${contractQuery}`} />
      </div>
    </div>
  );
}
