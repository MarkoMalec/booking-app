"use client";

import { cn } from "~/lib/utils";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { useTransitionState } from "next-transition-router";
import { useRef } from "react";

export function TitleH2({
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
      if (!ref.current) return;

      const spans = gsap.utils.toArray(
        ref.current.querySelectorAll("span")
      ) as HTMLSpanElement[];

      if (spans.length === 0) return;

      if (isReady) {
        gsap
          .timeline({
            scrollTrigger: {
              trigger: ref.current,
              start: "-100px bottom",
              end: "-100px bottom",
            //   onLeaveBack: () => {
            //     gsap.to(ref.current, {
            //       autoAlpha: 0,
            //       y: "120%",
            //       ease: "circ.out",
            //       stagger: {
            //         each: 0.2,
            //       },
            //     });
            //   },
            //   onEnter: () => {
            //     gsap.to(ref.current, {
            //       autoAlpha: 1,
            //       y: "0%",
            //       ease: "circ.out",
            //       stagger: {
            //         each: 0.2,
            //       },
            //     });
            //   },
            },
          })
          .set(ref.current, {
            autoAlpha: 1,
          })
          .from(spans, {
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
    <h2 ref={ref} className={cn(className, "invisible")}>
      <div className="overflow-hidden py-2">{children}</div>
    </h2>
  );
}
