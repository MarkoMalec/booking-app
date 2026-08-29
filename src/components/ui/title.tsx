"use client";

import type { ComponentPropsWithoutRef } from "react";

import { cn } from "~/lib/utils";
import { useTitleAnimation } from "~/components/ui/use-title-animation";

type TitleProps = ComponentPropsWithoutRef<"h1">;

export function Title({ children, className, ...props }: TitleProps) {
  const ref = useTitleAnimation();

  return (
    <h1
      ref={ref}
      className={cn(
        className,
        "invisible text-wrap [font-kerning:none] [text-rendering:optimizeSpeed]",
      )}
      {...props}
    >
      {children}
    </h1>
  );
}
