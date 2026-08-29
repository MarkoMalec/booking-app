"use client";

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "~/lib/utils";
import { useTitleAnimation } from "~/components/ui/use-title-animation";

type TitleH2Props = ComponentPropsWithoutRef<"h2">;

export function TitleH2({ children, className, ...props }: TitleH2Props) {
  const ref = useTitleAnimation();

  return (
    <h2
      ref={ref}
      className={cn(
        className,
        "invisible text-wrap [font-kerning:none] [text-rendering:optimizeSpeed]",
      )}
      {...props}
    >
      {children}
    </h2>
  );
}
