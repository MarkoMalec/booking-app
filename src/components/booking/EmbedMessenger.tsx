"use client";

import { useEffect, useRef } from "react";

export function EmbedMessenger({
  parentOrigin,
  children,
}: {
  parentOrigin?: string;
  children: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!parentOrigin || window.parent === window || !root.current) return;
    const sendHeight = () => {
      window.parent.postMessage(
        {
          type: "booking:resize",
          version: 1,
          height: Math.ceil(root.current?.getBoundingClientRect().height ?? 0),
        },
        parentOrigin,
      );
    };
    window.parent.postMessage(
      { type: "booking:ready", version: 1 },
      parentOrigin,
    );
    const observer = new ResizeObserver(sendHeight);
    observer.observe(root.current);
    sendHeight();
    return () => observer.disconnect();
  }, [parentOrigin]);

  return (
    <div
      ref={root}
      className="booking-embed-root h-dvh overflow-hidden bg-transparent md:h-auto md:overflow-visible"
    >
      {children}
    </div>
  );
}
