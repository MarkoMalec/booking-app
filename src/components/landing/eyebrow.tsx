import type { ReactNode } from "react";

type EyebrowProps = {
  children: ReactNode;
  tone?: "light" | "dark";
};

export function Eyebrow({ children, tone = "light" }: EyebrowProps) {
  return (
    <span
      className={
        tone === "light"
          ? "inline-flex items-center gap-2 rounded-full border border-[#183126]/10 bg-white/35 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#183126]/55 backdrop-blur-xs"
          : "inline-flex items-center gap-2 rounded-full border border-[#f3ecdd]/15 bg-[#f3ecdd]/5 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.17em] text-[#f3ecdd]/55 backdrop-blur-xs"
      }
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#d86f3d]" />
      {children}
    </span>
  );
}
