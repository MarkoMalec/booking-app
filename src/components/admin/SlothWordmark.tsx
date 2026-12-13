import { cn } from "~/lib/utils";

/**
 * The sloth mark and "sloth." in the current text colour: one SVG used as a
 * mask, so the same logo is cream in the sidebar and green in the phone app
 * bar. The dot is always clay.
 */
export function SlothWordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-[0.35em] font-bold", className)}>
      <span
        aria-hidden
        className="aspect-[157/164] h-[1.15em] shrink-0 bg-current"
        style={{
          mask: "url(/assets/logo/sloth-3-black.svg) center / contain no-repeat",
        }}
      />
      <span>
        sloth<span className="text-sidebar-accent">.</span>
      </span>
    </span>
  );
}
