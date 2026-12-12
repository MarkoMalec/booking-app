import Link from "next/link";
import { TriangleAlert } from "lucide-react";
import { plural } from "~/lib/dashboard/labels";
import type { AttentionItem } from "~/lib/dashboard/types";

/**
 * The only part of the page that asks for a decision, so it sits above
 * everything and disappears when there is nothing to decide.
 */
export function NeedsAttention({ items }: { items: AttentionItem[] }) {
  if (items.length === 0) return null;

  return (
    <section
      aria-label="Traži pažnju"
      className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-accent px-4 py-3 text-accent-foreground"
    >
      <TriangleAlert className="size-[18px] shrink-0" aria-hidden="true" />
      <strong className="text-sm font-semibold">
        {items.length}{" "}
        {plural(items.length, "stvar traži", "stvari traže", "stvari traži")}{" "}
        pažnju
      </strong>
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          title={item.detail}
          className="text-sm underline underline-offset-2 hover:no-underline"
        >
          {item.title}
        </Link>
      ))}
    </section>
  );
}
