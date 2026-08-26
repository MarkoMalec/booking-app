"use client";

import Link, { LinkProps } from "next/link";
import React, { useRef, useLayoutEffect } from "react";
import { cn } from "~/lib/utils";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(SplitText);
}

interface ScrollingLinkProps extends LinkProps {
  children: React.ReactNode;
  className?: string;
  spanWrapperClassName?: string;
  spanTextClassName?: string;
}

const ScrollingLink: React.FC<ScrollingLinkProps> = ({
  children,
  href,
  className,
  spanWrapperClassName,
  spanTextClassName,
  ...rest
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const originalTextRef = useRef<HTMLDivElement>(null);
  const duplicateTextRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);
  const splitOriginalRef = useRef<SplitText | null>(null);
  const splitDuplicateRef = useRef<SplitText | null>(null);

  useLayoutEffect(() => {
    if (
      !containerRef.current ||
      !originalTextRef.current ||
      !duplicateTextRef.current ||
      typeof children !== "string"
    ) {
      return;
    }

    splitOriginalRef.current = new SplitText(originalTextRef.current, {
      type: "chars",
    });
    splitDuplicateRef.current = new SplitText(duplicateTextRef.current, {
      type: "chars",
    });
    const originalChars = splitOriginalRef.current.chars;
    const duplicateChars = splitDuplicateRef.current.chars;

    gsap.set(duplicateChars, {
      yPercent: 100,
      skewY: 5,
      opacity: 1,
    });

    gsap.set(originalChars, {
      yPercent: 0,
      skewY: 0,
      opacity: 1,
    });

    // --- Animation Timeline ---
    timelineRef.current = gsap
      .timeline({ paused: true })
      .to(originalChars, {
        yPercent: -110,
        skewY: -5,
        opacity: 1,
        stagger: 0.008,
        duration: 0.5,
        ease: "power1.inOut",
      })
      // Animate duplicate characters in (from below to center, unskewed)
      // The "-=0.5" starts this animation slightly before the previous one finishes
      .to(
        duplicateChars,
        {
          yPercent: 0,
          skewY: 0,
          opacity: 1,
          stagger: 0.008,
          duration: 0.5,
          ease: "power1.inOut",
        },
        "-=0.5",
      ); // Adjust overlap timing as needed

    // --- Event Listeners ---
    const container = containerRef.current;
    const handleMouseEnter = () => timelineRef.current?.play();
    const handleMouseLeave = () => timelineRef.current?.reverse();

    container.addEventListener("mouseenter", handleMouseEnter);
    container.addEventListener("mouseleave", handleMouseLeave);

    // --- Cleanup ---
    return () => {
      container.removeEventListener("mouseenter", handleMouseEnter);
      container.removeEventListener("mouseleave", handleMouseLeave);
      // Kill timeline and revert SplitText to prevent memory leaks
      timelineRef.current?.kill();
      splitOriginalRef.current?.revert();
      splitDuplicateRef.current?.revert();
      splitOriginalRef.current = null; // Clear refs
      splitDuplicateRef.current = null;
      timelineRef.current = null;
    };
  }, [children]); // Rerun effect if children change

  // Warn if children isn't a simple string
  if (typeof children !== "string" && process.env.NODE_ENV === "development") {
    console.warn(
      "ScrollingLink: children should ideally be a string for the GSAP SplitText animation to work correctly.",
    );
  }

  return (
    <Link href={href} className={cn("group inline-block", className)} {...rest}>
      {/* Container span: Relative positioning and overflow hidden are key */}
      <div
        ref={containerRef}
        className={cn(
          "relative block overflow-hidden", // Essential container styles
          spanWrapperClassName,
        )}
      >
        {/* Original text span */}
        <div
          ref={originalTextRef}
          className={cn(
            "block whitespace-nowrap", // Prevent wrapping during split/animation
            spanTextClassName,
          )}
        >
          {children}
        </div>

        {/* Duplicate text span (absolutely positioned) */}
        <div
          ref={duplicateTextRef}
          aria-hidden="true"
          className={cn(
            "absolute inset-0 block whitespace-nowrap", // Position over original, prevent wrap
            spanTextClassName,
          )}
        >
          {children}
        </div>
      </div>
    </Link>
  );
};

export default ScrollingLink;
