import Link from "next/link";
import type { ReactNode } from "react";

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let index = 0;
  for (const match of text.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > last) nodes.push(text.slice(last, start));
    const token = match[0];
    const key = `${keyPrefix}-${index}`;
    index += 1;
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-ink">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith("`") && token.endsWith("`")) {
      nodes.push(
        <code key={key} className="rounded bg-panel-2 px-1 py-0.5 font-mono text-[0.85em] text-ink">
          {token.slice(1, -1)}
        </code>,
      );
    } else {
      const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(token);
      const href = link?.[2] ?? "";
      const label = link?.[1] ?? token;
      if (href.startsWith("/")) {
        nodes.push(
          <Link key={key} href={href} className="text-accent hover:underline">
            {label}
          </Link>,
        );
      } else {
        nodes.push(
          <a key={key} href={href} className="text-accent hover:underline" target="_blank" rel="noreferrer">
            {label}
          </a>,
        );
      }
    }
    last = start + token.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function splitTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((cell) => cell.trim());
}

function isTableDivider(line: string): boolean {
  return /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line.trim());
}

export function MarkdownDoc({ source }: { source: string }) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let block = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push(
        <h1 key={block} className="text-3xl font-semibold">
          {renderInline(trimmed.slice(2), `h1-${block}`)}
        </h1>,
      );
      block += 1;
      i += 1;
      continue;
    }
    if (trimmed.startsWith("## ")) {
      blocks.push(
        <h2 key={block} className="mt-8 text-xl font-semibold">
          {renderInline(trimmed.slice(3), `h2-${block}`)}
        </h2>,
      );
      block += 1;
      i += 1;
      continue;
    }
    if (trimmed.startsWith("### ")) {
      blocks.push(
        <h3 key={block} className="mt-5 text-base font-semibold">
          {renderInline(trimmed.slice(4), `h3-${block}`)}
        </h3>,
      );
      block += 1;
      i += 1;
      continue;
    }

    const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed);
    if (image) {
      const alt = image[1] ?? "";
      const src = image[2] ?? "";
      if (src.startsWith("/help/")) {
        blocks.push(
          <figure key={block} className="mt-4 overflow-hidden rounded-card border border-line bg-panel-2">
            <img src={src} alt={alt} className="block h-auto w-full" />
            {alt ? (
              <figcaption className="border-t border-line px-3 py-2 text-xs leading-5 text-quiet">{alt}</figcaption>
            ) : null}
          </figure>,
        );
      }
      block += 1;
      i += 1;
      continue;
    }

    if (trimmed.startsWith("|") && i + 1 < lines.length && isTableDivider(lines[i + 1] ?? "")) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith("|")) {
        rows.push(splitTableRow(lines[i] ?? ""));
        i += 1;
      }
      blocks.push(
        <div key={block} className="mt-4 overflow-x-auto rounded-card border border-line">
          <table className="w-full min-w-120 text-left text-sm">
            <thead className="border-b border-line text-quiet">
              <tr>
                {headers.map((header, hi) => (
                  <th key={hi} className="px-3 py-2 font-medium">
                    {renderInline(header, `th-${block}-${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri} className="border-t border-line">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-3 py-2 align-top">
                      {renderInline(cell, `td-${block}-${ri}-${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      block += 1;
      continue;
    }

    const listMatch = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (listMatch) {
      const ordered = /^\d+\./.test(listMatch[2] ?? "");
      const items: { indent: number; text: string }[] = [];
      while (i < lines.length) {
        const itemMatch = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i] ?? "");
        if (!itemMatch) break;
        items.push({ indent: itemMatch[1]?.length ?? 0, text: itemMatch[3] ?? "" });
        i += 1;
      }
      const ListTag = ordered ? "ol" : "ul";
      blocks.push(
        <ListTag
          key={block}
          className={`mt-3 space-y-1.5 pl-5 text-sm leading-6 text-quiet ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item, ii) => {
            const checkbox = /^\[([ xX])\]\s+(.*)$/.exec(item.text);
            const label = checkbox ? checkbox[2] : item.text;
            return (
              <li key={ii} className={item.indent >= 2 ? "ml-4" : undefined}>
                {checkbox ? <span className="mr-2 text-ink">{checkbox[1] === " " ? "☐" : "☑"}</span> : null}
                {renderInline(label ?? "", `li-${block}-${ii}`)}
              </li>
            );
          })}
        </ListTag>,
      );
      block += 1;
      continue;
    }

    const para: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] ?? "";
      const nextTrim = next.trim();
      if (
        !nextTrim ||
        nextTrim.startsWith("#") ||
        nextTrim.startsWith("|") ||
        nextTrim.startsWith("![") ||
        /^(\s*)([-*]|\d+\.)\s+/.test(next)
      ) {
        break;
      }
      para.push(nextTrim);
      i += 1;
    }
    blocks.push(
      <p key={block} className="mt-3 text-sm leading-6 text-quiet">
        {renderInline(para.join(" "), `p-${block}`)}
      </p>,
    );
    block += 1;
  }

  return <article className="max-w-5xl">{blocks}</article>;
}
