import type { ReactNode } from "react";
import { cn } from "~/lib/utils";

/** The one content width for list, form and settings pages. */
export function PageContainer({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 max-w-(--breakpoint-2xl) space-y-6 pb-12",
        className,
      )}
    >
      {children}
    </div>
  );
}
