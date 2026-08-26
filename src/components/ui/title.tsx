"use client";

import { cn } from "~/lib/utils";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { useTransitionState } from "next-transition-router";
import { useRef } from "react";

export function Title({
  children,
  className,
}: {
  children: React.ReactNode;
  className: string;
}) {
  const { isReady } = useTransitionState();
  const ref = useRef<HTMLHeadingElement | null>(null);

  useGSAP(
    () => {
      if (isReady) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: ref.current,
              start: "top bottom",
              end: "top bottom",
            },
          })
          .set(ref.current, {
            autoAlpha: 1,
          })
          .from("span", {
            y: "120%",
            duration: 0.6,
            ease: "circ.out",
            stagger: {
              each: 0.2,
            },
          });
      }
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={cn(className, "invisible overflow-hidden")}>
      {children}
    </div>
  );
}
