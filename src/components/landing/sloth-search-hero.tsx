import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SlothHero } from "~/components/landing/sloth-hero";
import { PortalCategoryTiles } from "~/components/portal/category-tiles";
import { PortalSearchBar } from "~/components/portal/search-bar";
import { PortalSearchRoot } from "~/components/portal/search-root";

/**
 * Homepage hero: the headline sits above the sloth (which
 * looks up at it at rest), the portal search sits on its belly. The hero stops
 * short of the fold so the marquee peeks in. The head keeps following the
 * cursor over every element.
 */
export function SlothSearchHero() {
  return (
    <PortalSearchRoot>
      <SlothHero
        // The sloth is sized from the headline, so its head always tucks over the
        // bottom ~30% of "bez žurbe." and its feet reach the floor, at any screen size.
        // --fs: headline size. --head-top: where the head should start (headline
        // top + lines - overlap). --hero-h: screen minus the marquee peek.
        // In the 4K frame the fur starts at 10.4% and the feet end at ~94%.
        className={[
          "overflow-hidden pt-0 sm:overflow-hidden lg:max-h-none",
          "min-h-[var(--hero-h)] sm:min-h-[var(--hero-h)] lg:min-h-[var(--hero-h)]",
          "[--fs:clamp(2.75rem,11vw,5rem)] lg:[--fs:clamp(3.5rem,5.4vw,6rem)]",
          "[--hero-h:max(36rem,calc(100svh_-_7rem))] sm:[--hero-h:max(40rem,calc(100svh_-_10rem))]",
          // 3 headline lines on phones, 2 from sm.
          "[--head-top:calc(5.5rem_+_2.55_*_var(--fs))] sm:[--head-top:calc(6rem_+_1.6_*_var(--fs))]",
          "[--frame-h:calc((var(--hero-h)_-_var(--head-top))_/_0.85)]",
        ].join(" ")}
        frameClassName="h-[var(--frame-h)] w-auto max-w-none shrink-0 self-start mt-[calc(var(--head-top)_-_0.104_*_var(--frame-h))]"
        behind={
          <>
            <div
              aria-hidden="true"
              className="absolute inset-0 [mask-image:linear-gradient(to_bottom,black_70%,transparent)]"
              style={{
                backgroundImage:
                  "radial-gradient(ellipse 34rem 30rem at 50% 68%, rgb(255 255 255 / 0.75), transparent 70%), radial-gradient(ellipse 34rem 24rem at 30% 18%, rgb(216 111 61 / 0.12), transparent 70%), radial-gradient(ellipse 34rem 24rem at 70% 22%, rgb(154 185 174 / 0.28), transparent 70%)",
              }}
            />
            {/* Contact shadow, so the sloth stands on the page instead of floating. */}
            <div
              aria-hidden="true"
              // Gradient, not blur: a blur would spill past the hero and get clipped into a hard band.
              className="absolute bottom-0 left-1/2 h-16 w-[min(80vw,28rem)] -translate-x-1/2 [background:radial-gradient(closest-side,rgb(24_49_38/0.15),transparent)]"
            />

            {/* Under the sloth: if a short screen pushes the head up, fur overlaps the type, not the reverse. */}
            <div className="absolute inset-x-0 top-[5.5rem] flex flex-col items-center px-6 text-center sm:top-24">
              <h1 className="text-balance text-[length:var(--fs)] font-semibold leading-[0.95] tracking-[-0.06em] text-[#183126]">
                Vaš sljedeći termin,
                <span className="relative mx-auto block w-fit font-normal italic text-[#d86f3d]">
                  bez žurbe.
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 300 12"
                    preserveAspectRatio="none"
                    className="absolute -bottom-1 left-0 h-3 w-full text-[#d86f3d]/40"
                  >
                    <path d="M2 9C60 3 140 2 298 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                </span>
              </h1>
            </div>
          </>
        }
        belly={
          <div className="flex w-[min(92vw,48rem)] flex-col items-center">
            <PortalSearchBar className="pointer-events-auto" />
            <PortalCategoryTiles className="pointer-events-auto mt-4 hidden sm:flex [&>button]:bg-white/75 [&>button]:shadow-sm" />
          </div>
        }
      >
        <div className="container absolute inset-x-0 bottom-0 hidden justify-end pb-8 lg:flex">
          <Link
            href="/cijene"
            className="group pointer-events-auto flex flex-col items-end text-right"
          >
            <span className="text-[11px] font-semibold uppercase tracking-[0.17em] text-[#183126]/45">
              Vodite salon?
            </span>
            <span className="mt-1.5 inline-flex items-center gap-1.5 text-lg font-medium text-[#183126] underline decoration-[#d86f3d]/40 underline-offset-4 transition-colors group-hover:decoration-[#d86f3d]">
              Pogledajte planove
              <ArrowUpRight
                className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </span>
          </Link>
        </div>
      </SlothHero>
    </PortalSearchRoot>
  );
}
