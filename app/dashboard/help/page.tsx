import Link from "next/link";
import { MarkdownDoc } from "@/components/portal/markdown-doc";
import { requirePortal } from "@/lib/portal/guard";
import { helpDocsForRole, resolveHelpDoc, rewriteHelpLinks } from "@/lib/portal/help";

export default async function HelpPage({
  searchParams,
}: {
  searchParams?: { doc?: string } | Promise<{ doc?: string }>;
}) {
  const ctx = await requirePortal();
  const params = await Promise.resolve(searchParams ?? {});
  const docs = helpDocsForRole(ctx.role);
  const current = resolveHelpDoc(ctx.role, params.doc);

  return (
    <div>
      <p className="text-sm text-quiet">{ctx.tenantName}</p>
      <h1 className="mt-1 text-3xl font-semibold">Help</h1>
      <p className="mt-2 max-w-3xl text-sm text-quiet">{current.summary}</p>

      {docs.length > 1 ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {docs.map((doc) => {
            const active = doc.id === current.id;
            return (
              <Link
                key={doc.id}
                href={`/dashboard/help?doc=${doc.id}`}
                className={`inline-flex h-10 items-center rounded-full px-4 text-sm ${
                  active
                    ? "bg-accent font-medium text-accent-ink"
                    : "border border-line text-ink hover:border-accent"
                }`}
              >
                {doc.title}
              </Link>
            );
          })}
        </div>
      ) : null}

      <div className="mt-6 rounded-card border border-line bg-panel p-5 sm:p-6">
        <MarkdownDoc source={rewriteHelpLinks(current.source, ctx.role)} />
      </div>
    </div>
  );
}
