"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

export function useTitleAnimation() {
  const ref = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const title = ref.current;
      if (!title) return;

      const media = gsap.matchMedia();

      media.add("(prefers-reduced-motion: no-preference)", () => {
        const split = SplitText.create(title, {
          type: "lines,words,chars",
          mask: "lines",
          autoSplit: true,
          tag: "span",
          wordsClass: "inline-block whitespace-nowrap",
          charsClass: "inline-block will-change-transform",
          onSplit(self) {
            gsap.set(self.chars, {
              yPercent: 115,
              autoAlpha: 0,
            });
            gsap.set(title, { autoAlpha: 1 });

            return gsap.to(self.chars, {
              yPercent: 0,
              autoAlpha: 1,
              duration: 0.8,
              ease: "power3.out",
              force3D: true,
              stagger: {
                each: 0.022,
                from: "start",
              },
              scrollTrigger: {
                trigger: title,
                start: "top 85%",
                toggleActions: "play none none none",
                once: true,
              },
              onComplete: () => self.revert(),
            });
          },
        });

        return () => split.revert();
      });

      media.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(title, { autoAlpha: 1 });
      });

      return () => media.revert();
    },
    { scope: ref },
  );

  return ref;
}
