import Link, { type LinkProps } from "next/link";
import { cn } from "~/lib/utils";

export function ButtonFront({
  children,
  back = false,
  className,
  ...rest
}: {
  children: React.ReactNode;
  back?: boolean;
  className?: string;
} & LinkProps) {
  return (
    <Link
      className={cn(
        "inline-flex items-center justify-between gap-8 rounded-md bg-primary px-6 py-3 text-left text-xl font-medium uppercase text-primary-foreground transition-opacity hover:opacity-90 lg:text-2xl",
        className,
      )}
      {...rest}
    >
      {back && <span aria-hidden="true">←</span>}
      {children}
      {!back && <span aria-hidden="true">→</span>}
    </Link>
  );
}
