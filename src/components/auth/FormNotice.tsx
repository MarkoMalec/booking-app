import type { LucideIcon } from "lucide-react";

import { cn } from "~/lib/utils";

/*
 * Result banners for the Sloth. auth screens.
 *
 * The palette is the one `auth-ui.tsx` samples from the landing page --
 * forest #183126 · ember #d86f3d · cream #f3ecdd -- so both tones are pulled
 * toward that warmth on purpose. A stock red and a stock emerald read as
 * someone else's UI dropped onto the cream card, and the emerald in particular
 * fought the sage green the brand panel already owns.
 *
 * Error red sits at a deeper, redder hue than the ember submit button so the
 * two are never mistaken for each other on the same screen.
 */
const TONES = {
  error: {
    shell:
      "border-[#a8392b]/20 bg-[#a8392b]/[0.07] text-[#8c2f22] shadow-[0_12px_26px_-18px_rgba(168,57,43,0.75)]",
    chip: "bg-[#a8392b]/[0.12] text-[#a8392b]",
    role: "alert",
  },
  success: {
    shell:
      "border-[#2f6b4f]/20 bg-[#2f6b4f]/[0.07] text-[#265640] shadow-[0_12px_26px_-18px_rgba(47,107,79,0.75)]",
    chip: "bg-[#2f6b4f]/[0.12] text-[#2f6b4f]",
    role: "status",
  },
} as const;

export type FormNoticeTone = keyof typeof TONES;

export interface FormNoticeProps {
  tone: FormNoticeTone;
  icon: LucideIcon;
  message?: string;
  className?: string;
}

export const FormNotice = ({
  tone,
  icon: Icon,
  message,
  className,
}: FormNoticeProps) => {
  if (!message) return null;

  const { shell, chip, role } = TONES[tone];

  return (
    <div
      // Errors interrupt, confirmations wait their turn. Both matter here
      // because the banner renders below the fold of a focused submit button.
      role={role}
      className={cn(
        "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13.5px] font-medium leading-snug",
        "duration-300 animate-in fade-in-0 slide-in-from-top-1",
        shell,
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-lg",
          chip,
        )}
      >
        <Icon className="size-3.5" />
      </span>
      {/* Nudged down so a single line optically centres against the chip. */}
      <p className="pt-[3px]">{message}</p>
    </div>
  );
};
