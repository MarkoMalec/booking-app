"use client";

import Image from "next/image";
import Link from "next/link";
import { Check, Eye, EyeOff } from "lucide-react";
import type { ReactNode } from "react";

/*
 * Shared chrome for the Sloth. auth screens.
 * Palette is sampled from the product landing page:
 *   #183126 forest  ·  #d86f3d ember  ·  #f3ecdd cream  ·  #9ab9ae sage
 */

/* Card surface is #fffdf8 — the floating labels sit on the border and reuse it. */

export const authInputClass =
  "peer h-12 rounded-xl border-[#183126]/15 bg-transparent px-3.5 text-[15px] text-[#183126] shadow-none transition-colors placeholder:text-transparent hover:border-[#183126]/30 focus-visible:border-[#d86f3d] focus-visible:ring-4 focus-visible:ring-[#d86f3d]/15 disabled:opacity-60 aria-[invalid=true]:border-destructive/50 aria-[invalid=true]:focus-visible:border-destructive aria-[invalid=true]:focus-visible:ring-destructive/15";

export const authFloatingLabelClass =
  "pointer-events-none absolute start-2.5 top-0 z-10 origin-[0] -translate-y-1/2 scale-[0.8] transform bg-[#fffdf8] px-1.5 text-[15px] font-medium text-[#183126]/55 duration-200 peer-placeholder-shown:top-1/2 peer-placeholder-shown:scale-100 peer-placeholder-shown:font-normal peer-placeholder-shown:text-[#183126]/40 peer-focus:top-0 peer-focus:scale-[0.8] peer-focus:font-medium peer-focus:text-[#d86f3d]";

/* A Select trigger has no placeholder, so the floating-label trick has nothing
   to key off. These two pair up instead: the trigger matches the inputs, and
   the label simply starts life in the floated position. */
export const authSelectClass =
  "h-12 w-full rounded-xl border-[#183126]/15 bg-transparent px-3.5 text-[15px] text-[#183126] shadow-none transition-colors hover:border-[#183126]/30 focus:border-[#d86f3d] focus:outline-none focus:ring-4 focus:ring-[#d86f3d]/15 disabled:opacity-60";

export const authStaticLabelClass =
  "pointer-events-none absolute start-2.5 top-0 z-10 origin-[0] -translate-y-1/2 scale-[0.8] transform bg-[#fffdf8] px-1.5 text-[15px] font-medium text-[#183126]/55";

/* Secondary action for screens that pair one with the ember submit button. */
export const authGhostClass =
  "h-12 rounded-xl px-4 text-[15px] font-medium text-[#183126]/60 transition-colors hover:bg-[#183126]/[0.06] hover:text-[#183126] disabled:opacity-40";

export const authSubmitClass =
  "group mt-6 h-12 w-full rounded-xl bg-[#d86f3d] text-[15px] font-medium tracking-[-0.01em] text-[#fffdf8] shadow-[0_16px_32px_-14px_rgba(216,111,61,0.85)] transition-all hover:-translate-y-0.5 hover:bg-[#c96032] hover:text-[#fffdf8] hover:shadow-[0_20px_38px_-14px_rgba(201,96,50,0.9)] focus-visible:ring-2 focus-visible:ring-[#183126]/30 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffdf8] active:translate-y-0 disabled:translate-y-0 disabled:shadow-none";

export const authLinkClass =
  "font-medium text-[#d86f3d] underline decoration-[#d86f3d]/35 underline-offset-4 transition-colors hover:text-[#c96032] hover:decoration-[#c96032]";

/** Eye toggle for password fields. Expects an `relative` positioned parent. */
export const PasswordToggle = ({
  revealed,
  onToggle,
  disabled,
}: {
  revealed: boolean;
  onToggle: () => void;
  disabled?: boolean;
}) => {
  const Icon = revealed ? EyeOff : Eye;

  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={disabled}
      tabIndex={-1}
      aria-label={revealed ? "Sakrij lozinku" : "Prikaži lozinku"}
      className="absolute end-1.5 top-1/2 z-10 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-lg text-[#183126]/40 transition-colors hover:bg-[#183126]/5 hover:text-[#183126]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d86f3d]/40 disabled:opacity-40"
    >
      <Icon className="h-[18px] w-[18px]" />
    </button>
  );
};

/** The mascot draped over the top edge of the card. */
const SlothMascot = () => (
  <Image
    src="/assets/auth/sloth-auth.png"
    alt=""
    aria-hidden
    priority
    width={600}
    height={350}
    className="pointer-events-none absolute -top-[108px] right-0 z-10 h-[170px] select-none object-contain drop-shadow-[0_24px_36px_rgba(24,49,38,0.22)] sm:-right-[30px] sm:-top-[220px] sm:h-[350px]"
  />
);

export type AuthShellProps = {
  /** Small caps line above the panel headline. */
  eyebrow: string;
  /** Headline on the forest-green panel. */
  panelTitle: string;
  /** Short reassurance bullets under the headline. */
  panelPoints: string[];
  children: ReactNode;
};

export const AuthShell = ({
  eyebrow,
  panelTitle,
  panelPoints,
  children,
}: AuthShellProps) => (
  // The landmark lives here rather than in a layout: these three screens are
  // the only pages that render this shell, and none of them wrap it in one.
  <main className="relative flex min-h-screen justify-center overflow-x-clip bg-[#f7eee2] px-4 py-10 sm:px-6">
    {/* Ambient brand glows */}
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-0 h-[44rem] w-[44rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9ab9ae]/30 blur-[130px]"
    />

    {/* `m-auto` centres on tall viewports but degrades to top-aligned when the
        card plus the mascot's headroom outgrows the screen, so nothing clips. */}
    <div className="relative m-auto w-full max-w-5xl pt-[70px] sm:pt-[100px]">
      <div className="relative flex rounded-[1.75rem] border border-[#183126]/10 bg-[#fffdf8] shadow-[0_40px_90px_-32px_rgba(24,49,38,0.45)]">
        <SlothMascot />

        {/* Form column */}
        <div className="relative z-20 flex w-full flex-col justify-center p-7 sm:p-9 md:w-1/2">
          <Link
            href="/"
            aria-label="Sloth. početna stranica"
            className="mb-7 inline-block w-fit text-2xl font-semibold tracking-[-0.04em] text-[#183126] transition-opacity hover:opacity-70"
          >
            sloth<span className="text-[#d86f3d]">.</span>
          </Link>
          {children}
        </div>

        {/* Brand panel — the mascot's arms drape over its top, so copy sits low. */}
        <div className="hidden w-1/2 p-3 md:block">
          <div className="relative flex h-full min-h-[440px] flex-col justify-center overflow-hidden rounded-[1.4rem] bg-[#183126] p-7 pt-[9.5rem]">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#d86f3d]/40 blur-[70px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -bottom-28 -left-24 h-64 w-64 rounded-full bg-[#9ab9ae]/25 blur-[80px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute -left-10 -right-10 top-10 aspect-square rounded-full border border-[#f3ecdd]/10"
            />

            <div className="relative">
              <p className="text-[0.68rem] font-medium uppercase tracking-[0.28em] text-[#d86f3d]">
                {eyebrow}
              </p>
              <p className="mt-3 text-[1.65rem] font-semibold leading-[1.14] tracking-[-0.045em] text-[#f3ecdd]">
                {panelTitle}
              </p>
              <ul className="mt-6 space-y-2.5">
                {panelPoints.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 text-[0.8rem] leading-snug text-[#f3ecdd]/70"
                  >
                    <Check
                      aria-hidden
                      className="mt-px h-3.5 w-3.5 shrink-0 text-[#9ab9ae]"
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  </main>
);
