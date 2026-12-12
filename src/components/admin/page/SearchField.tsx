import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { Input } from "~/components/ui/input";
import { cn } from "~/lib/utils";

/** The list search box: a magnifier, a visually hidden label, an input. */
export function SearchField({
  label,
  className,
  ...props
}: ComponentProps<typeof Input> & { label: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input aria-label={label} className="bg-card pl-9" {...props} />
    </div>
  );
}
