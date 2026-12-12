/* eslint-disable @next/next/no-img-element -- business logos are arbitrary remote URLs */
import { cn } from "~/lib/utils";
import type { PortalBusinessType } from "~/lib/portal/types";
import { BUSINESS_TYPE_ICONS, BUSINESS_TYPE_TONES } from "./business-type";

export function monogram(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (
    (words.length > 1
      ? `${words[0]![0]}${words[1]![0]}`
      : (words[0] ?? "?").slice(0, 2)
    ).toLocaleUpperCase("hr") || "?"
  );
}

/** The business' logo on a white tile, or its initials when it has none. */
export function ListingLogo({
  name,
  logoUrl,
  className,
}: {
  name: string;
  logoUrl: string | null;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-2xl bg-white text-sloth-ink shadow-[0_8px_24px_-12px_rgba(24,49,38,0.45)] ring-1 ring-sloth-ink/5",
        className,
      )}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain p-[12%]"
        />
      ) : (
        <span className="text-[0.9em] font-semibold tracking-[-0.04em]">
          {monogram(name)}
        </span>
      )}
    </span>
  );
}

/**
 * Generated cover art. The portal has no salon photography yet, so instead of
 * stock images each card gets a calm, type-coded composition: palette
 * gradient, concentric rings borrowed from the landing page, the type's icon
 * drawn large, and the business' own logo on top.
 */
export function ListingCover({
  name,
  type,
  logoUrl,
  className,
  logoClassName,
  children,
}: {
  name: string;
  type: PortalBusinessType;
  logoUrl: string | null;
  className?: string;
  logoClassName?: string;
  children?: React.ReactNode;
}) {
  const tone = BUSINESS_TYPE_TONES[type];
  const Icon = BUSINESS_TYPE_ICONS[type];
  return (
    <div
      className={cn("relative isolate overflow-hidden", className)}
      style={{
        background: `radial-gradient(120% 90% at 85% 10%, ${tone.to} 0%, ${tone.from} 70%)`,
      }}
    >
      <span
        aria-hidden="true"
        className="absolute right-[-18%] top-[-30%] aspect-square w-[85%] rounded-full border"
        style={{ borderColor: tone.ring }}
      />
      <span
        aria-hidden="true"
        className="absolute right-[-4%] top-[-10%] aspect-square w-[50%] rounded-full border"
        style={{ borderColor: tone.ring }}
      />
      <Icon
        aria-hidden="true"
        strokeWidth={1}
        className="absolute bottom-[-14%] left-[-6%] h-[78%] w-auto -rotate-12 opacity-[0.16]"
        style={{ color: tone.ink }}
      />
      <div className="absolute inset-0 grid place-items-center">
        <ListingLogo
          name={name}
          logoUrl={logoUrl}
          className={cn("h-16 w-16 text-xl", logoClassName)}
        />
      </div>
      {children}
    </div>
  );
}
