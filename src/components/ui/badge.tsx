import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "~/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-hidden focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground shadow-sm hover:bg-destructive/80",
        outline: "text-foreground",
        // Status tones. warn/bad keep foreground text: the terracotta and red
        // tokens fall under 4.5:1 as text on their own tints.
        ok: "rounded-full border-transparent bg-secondary font-medium text-chart-2",
        warn: "rounded-full border-transparent bg-accent font-medium text-accent-foreground dark:bg-chart-1/20 dark:text-foreground",
        bad: "rounded-full border-destructive/30 bg-destructive/10 font-medium text-foreground",
        info: "rounded-full border-transparent bg-info font-medium text-info-foreground",
        neutral:
          "rounded-full border-transparent bg-muted font-medium text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
