"use client";

import { useId, useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { Eyebrow } from "~/components/landing/eyebrow";
import { TitleH2 } from "~/components/ui/title-h2";
import { cn } from "~/lib/utils";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const MOTION_OK = "(prefers-reduced-motion: no-preference)";

/**
 * The ribbon is not painted by a fraction of the section's scroll — it is
 * painted to wherever this reading line crosses it. The wet end therefore sits
 * at the same height on every screen, and a chapter's gesture reaches its turn
 * exactly when that chapter is at rest, whatever the viewport.
 */
const REVEAL = 58; // % of the viewport, from the top

/** A chapter's life, in % of the viewport travelled by its focus. */
const LIFE_IN = 90;
const LIFE_OUT = 26;
const LIFE_END = 2;

/** How far a masked line travels to clear its mask, in % of its own height. */
const ROLL = 125;

/** Samples along the centreline. Half of them are used for the ribbon edges. */
const SAMPLES = 640;

type Anchor = [x: number, y: number, tension?: number];

/**
 * Gestures, not a formula. Each is authored in fractions of the band it runs
 * through — x of the track's width, y of that band's height — so the drawing
 * survives any viewport without a single breakpoint. The third number is the
 * tension at that anchor: under 1 whips the corner tight, over 1 lets the
 * stroke run wide and lazy past it. That asymmetry is the whole point; a
 * uniform spline is what makes a line look machined.
 */
const LEAD_IN: Anchor[] = [
  [0.5, 0, 1],
  [0.58, 0.22, 1.25],
  [0.42, 0.46, 0.85],
  [0.61, 0.72, 1.3],
  [0.4, 0.94, 0.95],
];

const chapters = [
  {
    number: "01",
    label: "Postavljanje",
    title: "Pet minuta",
    accent: "i gotovi ste.",
    lead: "Usluge, trajanja, cijene, radno vrijeme. Upišete jednom — sve se od tog trenutka računa samo.",
    meta: ["Usluge i cijene", "Radno vrijeme"],
    side: "left" as const,
    focus: 0.48,
    /* Wide right-hand arcs, each one wider than the last. */
    gesture: [
      [0.72, 0.1, 1.35],
      [0.9, 0.3, 0.7],
      [0.66, 0.48, 1.15],
      [0.88, 0.68, 0.75],
      [0.6, 0.9, 1.2],
    ] as Anchor[],
  },
  {
    number: "02",
    label: "Vaš link",
    title: "Jedan link.",
    accent: "Svugdje.",
    lead: "U bio na Instagramu, na Google profil, u odgovor na poruku. Tko ga otvori, odmah vidi vaše slobodne termine.",
    meta: ["Instagram bio", "Google profil", "Bez aplikacije"],
    side: "right" as const,
    focus: 0.44,
    /* Tighter and quicker than the first — a nervier passage down the left. */
    gesture: [
      [0.34, 0.08, 1.1],
      [0.1, 0.26, 0.65],
      [0.28, 0.44, 1.4],
      [0.06, 0.62, 0.7],
      [0.24, 0.8, 1.25],
      [0.08, 0.94, 0.8],
    ] as Anchor[],
  },
  {
    number: "03",
    label: "Rezervacije",
    title: "Termini stižu",
    accent: "dok spavate.",
    lead: "Bez poziva u 22:40 i bez deset poruka oko jednog termina. Klijent odabere sam, vama stigne obavijest.",
    meta: ["Radi 24/7", "Bez poziva"],
    side: "left" as const,
    focus: 0.46,
    /* One long diagonal sweep across the page, then a coil to burn it off. */
    gesture: [
      [0.34, 0.08, 1.4],
      [0.82, 0.24, 1.35],
      [0.94, 0.46, 0.6],
      [0.62, 0.62, 1.3],
      [0.88, 0.8, 0.7],
      [0.66, 0.94, 1.1],
    ] as Anchor[],
  },
  {
    number: "04",
    label: "Podsjetnici",
    title: "Nitko više",
    accent: "ne zaboravi.",
    lead: "Podsjetnik ode dan prije, sam od sebe. Prazan termin koji nitko nije najavio postaje rijetkost.",
    meta: ["Automatski", "Dan prije"],
    side: "right" as const,
    focus: 0.46,
    /* Plunging, with the sharpest corner in the whole drawing at 0.64. */
    gesture: [
      [0.4, 0.08, 1.2],
      [0.12, 0.28, 0.75],
      [0.3, 0.46, 1.45],
      [0.04, 0.64, 0.65],
      [0.26, 0.84, 1.3],
      [0.12, 0.96, 0.9],
    ] as Anchor[],
  },
  {
    number: "05",
    label: "Rezultat",
    title: "Kalendar pun.",
    accent: "Glava mirna.",
    lead: "Vi radite ono zbog čega ste otvorili salon. Raspored se u međuvremenu brine sam za sebe.",
    meta: ["Manje administracije", "Više termina"],
    side: "center" as const,
    focus: 0.48,
    /* The only gesture that crosses the middle: it runs behind the closing
       line rather than around it, and comes to rest dead centre. */
    gesture: [
      [0.44, 0.08, 1.3],
      [0.82, 0.26, 1.2],
      [0.3, 0.48, 1.4],
      [0.7, 0.68, 1.1],
      [0.46, 0.86, 0.9],
      [0.5, 1, 1],
    ] as Anchor[],
  },
];

type Point = { x: number; y: number };
type Node = Point & { tension: number };

const mirror = (a: Node, b: Node): Node => ({
  x: 2 * a.x - b.x,
  y: 2 * a.y - b.y,
  tension: a.tension,
});

/**
 * Catmull-Rom through the anchors, with the tangent at each end of a segment
 * scaled by that anchor's own tension. Because every anchor's y is greater
 * than the last and the tensions stay under 1.5, the control points come out
 * ordered in y too — which is what lets a page position be turned back into a
 * length further down.
 */
function stroke(nodes: Node[]) {
  if (nodes.length < 2) return "";

  const path = [
    mirror(nodes[0]!, nodes[1]!),
    ...nodes,
    mirror(nodes[nodes.length - 1]!, nodes[nodes.length - 2]!),
  ];

  let d = `M ${nodes[0]!.x.toFixed(1)} ${nodes[0]!.y.toFixed(1)}`;
  for (let i = 1; i < path.length - 2; i += 1) {
    const [p0, p1, p2, p3] = [
      path[i - 1]!,
      path[i]!,
      path[i + 1]!,
      path[i + 2]!,
    ];
    const a = p1.tension / 6;
    const b = p2.tension / 6;
    d +=
      ` C ${(p1.x + (p2.x - p0.x) * a).toFixed(1)} ${(p1.y + (p2.y - p0.y) * a).toFixed(1)}` +
      `, ${(p2.x - (p3.x - p1.x) * b).toFixed(1)} ${(p2.y - (p3.y - p1.y) * b).toFixed(1)}` +
      `, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Brush pressure along the stroke: three sine terms that never line up, so the
 * ribbon swells and starves without repeating, and a taper that brings both
 * ends to a point.
 */
function pressure(t: number) {
  const swell =
    0.72 +
    0.22 * Math.sin(t * Math.PI * 5.4 + 0.8) +
    0.1 * Math.sin(t * Math.PI * 12.6 + 2.4) +
    0.05 * Math.sin(t * Math.PI * 22.2 + 4.9);
  const taper = Math.min(t / 0.02, (1 - t) / 0.015, 1);
  return swell * Math.pow(Math.max(0, taper), 0.7);
}

/** Both edges of the ribbon, walked out along the normal and closed at the tips. */
function ribbon(points: Point[], halfWidth: (t: number) => number) {
  const last = points.length - 1;
  const left: string[] = [];
  const right: string[] = [];

  for (let i = 0; i <= last; i += 1) {
    const point = points[i]!;
    const before = points[Math.max(0, i - 1)]!;
    const after = points[Math.min(last, i + 1)]!;
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const run = Math.hypot(dx, dy) || 1;
    const w = halfWidth(i / last);
    const nx = (-dy / run) * w;
    const ny = (dx / run) * w;

    left.push(`${(point.x + nx).toFixed(1)} ${(point.y + ny).toFixed(1)}`);
    right.push(`${(point.x - nx).toFixed(1)} ${(point.y - ny).toFixed(1)}`);
  }

  return `M ${left.join(" L ")} L ${right.reverse().join(" L ")} Z`;
}

const SvgLine = () => {
  const raw = useId();
  const uid = raw.replace(/:/g, "");
  const maskId = `${uid}-draw`;
  const inkId = `${uid}-ink`;
  const glowId = `${uid}-glow`;

  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const rulerRef = useRef<SVGPathElement>(null);
  const maskRef = useRef<SVGPathElement>(null);
  const ghostRef = useRef<SVGPathElement>(null);
  const inkRef = useRef<SVGPathElement>(null);
  const gradientRef = useRef<SVGLinearGradientElement>(null);
  const tipRef = useRef<SVGGElement>(null);
  const tipGlowRef = useRef<SVGCircleElement>(null);
  const tipCoreRef = useRef<SVGCircleElement>(null);

  useGSAP(
    () => {
      const track = trackRef.current;
      const svg = svgRef.current;
      const ruler = rulerRef.current;
      const mask = maskRef.current;
      const ghost = ghostRef.current;
      const ink = inkRef.current;
      const gradient = gradientRef.current;
      const tip = tipRef.current;
      const tipGlow = tipGlowRef.current;
      const tipCore = tipCoreRef.current;
      if (
        !track ||
        !svg ||
        !ruler ||
        !mask ||
        !ghost ||
        !ink ||
        !gradient ||
        !tip ||
        !tipGlow ||
        !tipCore
      ) {
        return;
      }

      const bands = gsap.utils.toArray<HTMLElement>(
        track.querySelectorAll("[data-band]"),
      );
      const gestures = [LEAD_IN, ...chapters.map((chapter) => chapter.gesture)];
      if (bands.length !== gestures.length) return;

      let samples: Point[] = [];
      let total = 0;
      let height = 0;
      let base = 12;

      const measure = () => {
        const box = track.getBoundingClientRect();
        height = box.height;
        if (!box.width || !height) return;

        /* Every anchor is resolved against the band it belongs to, as it was
           actually laid out — so the drawing follows the type rather than the
           other way round, at any width and any font size. */
        const nodes = bands.flatMap((band, index) => {
          const rect = band.getBoundingClientRect();
          const top = rect.top - box.top;
          return gestures[index]!.map(([x, y, tension = 1]) => ({
            x: x * box.width,
            y: top + y * rect.height,
            tension,
          }));
        });

        const centreline = stroke(nodes);
        ruler.setAttribute("d", centreline);
        mask.setAttribute("d", centreline);

        total = ruler.getTotalLength();
        samples = Array.from({ length: SAMPLES + 1 }, (_, index) => {
          const point = ruler.getPointAtLength((index / SAMPLES) * total);
          return { x: point.x, y: point.y };
        });

        base = gsap.utils.clamp(7, 32, box.width / 44);
        const edges = ribbon(
          samples.filter((_, index) => index % 2 === 0),
          (t) => base * pressure(t),
        );
        ghost.setAttribute("d", edges);
        ink.setAttribute("d", edges);

        /* The mask has to be wider than the widest part of the ribbon, or the
           stroke would be revealed with its own edges shaved off. */
        mask.setAttribute("stroke-width", String(base * 2.6));
        svg.setAttribute("viewBox", `0 0 ${box.width} ${height}`);
        gradient.setAttribute("y2", String(height));
        tipGlow.setAttribute("r", String(base * 2.6));
        tipCore.setAttribute("r", String(base * 0.5));
      };

      /* y increases along the whole centreline, so the reading line meets it
         exactly once and a binary search says how much has been painted. */
      const lengthAtY = (y: number) => {
        if (samples.length < 2) return 0;
        if (y <= samples[0]!.y) return 0;
        if (y >= samples[SAMPLES]!.y) return total;

        let low = 0;
        let high = SAMPLES;
        while (high - low > 1) {
          const middle = (low + high) >> 1;
          if (samples[middle]!.y <= y) low = middle;
          else high = middle;
        }

        const a = samples[low]!;
        const b = samples[high]!;
        return (low + (y - a.y) / (b.y - a.y || 1)) * (total / SAMPLES);
      };

      const pointAt = (length: number) => {
        if (samples.length < 2 || !total) return { x: 0, y: 0 };
        const step = total / SAMPLES;
        const index = gsap.utils.clamp(
          0,
          SAMPLES - 1,
          Math.floor(length / step),
        );
        const a = samples[index]!;
        const b = samples[index + 1]!;
        const t = gsap.utils.clamp(0, 1, length / step - index);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      };

      const mm = gsap.matchMedia();

      mm.add(MOTION_OK, () => {
        /* Not named `length`: gsap reads a target carrying that property as
           array-like, finds no targets in it and animates nothing. */
        const brush = { drawn: 0 };

        const paint = () => {
          mask.style.strokeDashoffset = String(total - brush.drawn);
          const point = pointAt(brush.drawn);
          gsap.set(tip, {
            x: point.x,
            y: point.y,
            autoAlpha: brush.drawn > 1 && brush.drawn < total - 1 ? 1 : 0,
          });
        };

        const glide = gsap.quickTo(brush, "drawn", {
          duration: 0.5,
          ease: "power3",
          onUpdate: paint,
        });

        const target = () =>
          lengthAtY(
            gsap.utils.clamp(
              0,
              height,
              (window.innerHeight * REVEAL) / 100 -
                track.getBoundingClientRect().top,
            ),
          );

        measure();

        const trigger = ScrollTrigger.create({
          trigger: track,
          start: "top bottom",
          end: "bottom top",
          onUpdate: () => glide(target()),
          onRefresh: () => {
            measure();
            gsap.set(mask, { strokeDasharray: total });
            /* A refresh can move the whole drawing at once; easing towards
               that would paint a stroke nobody scrolled. */
            gsap.killTweensOf(brush);
            brush.drawn = target();
            paint();
          },
        });

        /* A chapter is tied to its own focus mark, which is also the point the
           ribbon's gesture turns at — so the type is at rest exactly when the
           drawing is, without either knowing about the other. */
        const span = LIFE_IN - LIFE_END;
        const arrive = (LIFE_IN - REVEAL) / span;
        const leave = (LIFE_IN - LIFE_OUT) / span;
        const exit = 1 - leave;

        gsap.utils.toArray<HTMLElement>("[data-chapter]").forEach((chapter) => {
          const focus = chapter.querySelector("[data-focus]");
          const rolls = chapter.querySelectorAll("[data-roll]");
          const softs = chapter.querySelectorAll("[data-soft]");
          const block = chapter.querySelector("[data-block]");
          const mark = chapter.querySelector("[data-mark]");
          const drift = Number(chapter.dataset.drift ?? 0);

          gsap
            .timeline({
              scrollTrigger: {
                trigger: focus,
                start: `top ${LIFE_IN}%`,
                end: `top ${LIFE_END}%`,
                scrub: 0.7,
              },
            })
            /* In: the lines climb out from behind their own masks. */
            .fromTo(
              rolls,
              { yPercent: ROLL },
              {
                yPercent: 0,
                duration: arrive * 0.82,
                stagger: arrive * 0.18,
                ease: "power3.out",
              },
              0,
            )
            .fromTo(
              softs,
              { autoAlpha: 0, y: 26 },
              {
                autoAlpha: 1,
                y: 0,
                duration: arrive * 0.7,
                stagger: arrive * 0.15,
                ease: "power2.out",
              },
              0,
            )
            .fromTo(
              block,
              { x: drift },
              { x: 0, duration: arrive, ease: "power2.out" },
              0,
            )
            /* A slow counter-drift on the numeral for the whole passage, so
               the page has depth even while the type is standing still. */
            .fromTo(
              mark,
              { yPercent: 16 },
              { yPercent: -16, duration: 1, ease: "none" },
              0,
            )
            .fromTo(
              mark,
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: arrive * 0.8, ease: "none" },
              0,
            )
            /* Out: the same lines keep going, up and out of the mask. */
            .to(
              rolls,
              {
                yPercent: -ROLL,
                duration: exit * 0.85,
                stagger: exit * 0.15,
                ease: "power2.in",
              },
              leave,
            )
            .to(
              softs,
              {
                autoAlpha: 0,
                y: -22,
                duration: exit * 0.7,
                stagger: exit * 0.15,
                ease: "power1.in",
              },
              leave,
            )
            .to(
              block,
              { x: -drift * 0.7, duration: exit, ease: "power2.in" },
              leave,
            )
            .to(
              mark,
              { autoAlpha: 0, duration: exit * 0.8, ease: "none" },
              leave,
            );
        });

        /* Content reflow — a font swapping in, a headline rewrapping — moves
           the bands without ever resizing the window. */
        let queued = 0;
        const resize = new ResizeObserver(() => {
          cancelAnimationFrame(queued);
          queued = requestAnimationFrame(() => ScrollTrigger.refresh());
        });
        resize.observe(track);

        return () => {
          cancelAnimationFrame(queued);
          resize.disconnect();
          trigger.kill();
          gsap.killTweensOf(brush);
        };
      });

      mm.add("(prefers-reduced-motion: reduce)", () => {
        const settle = () => {
          measure();
          gsap.set(mask, { strokeDasharray: "none", strokeDashoffset: 0 });
        };

        settle();
        gsap.set(tip, { autoAlpha: 0 });

        const resize = new ResizeObserver(settle);
        resize.observe(track);
        return () => resize.disconnect();
      });

      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="path-title"
      className="relative overflow-hidden"
    >
      <div ref={trackRef} className="container relative">
        <svg
          ref={svgRef}
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-4 inset-y-0 h-full w-auto overflow-visible sm:inset-x-8 lg:inset-x-16 xl:inset-x-20 2xl:inset-x-24"
          aria-hidden="true"
          
        >
          <defs>
            <linearGradient
              ref={gradientRef}
              id={inkId}
              gradientUnits="userSpaceOnUse"
              x1="0"
              y1="0"
              x2="0"
              y2="1000"
            >
              <stop offset="0%" stopColor="#e5975f" />
              <stop offset="28%" stopColor="#d86f3d" />
              <stop offset="58%" stopColor="#cd6134" />
              <stop offset="82%" stopColor="#c0512a" />
              <stop offset="100%" stopColor="#b8471f" />
            </linearGradient>
            <radialGradient id={glowId}>
              <stop offset="0%" stopColor="#f7b98c" stopOpacity="0.55" />
              <stop offset="55%" stopColor="#d86f3d" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#d86f3d" stopOpacity="0" />
            </radialGradient>
            <mask id={maskId}>
              <path
                ref={maskRef}
                fill="none"
                stroke="#fff"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </mask>
          </defs>

          <path ref={rulerRef} fill="none" stroke="none" />
          <path ref={ghostRef} fill="#183126" fillOpacity={0.06} />
          <path ref={inkRef} fill={`url(#${inkId})`} mask={`url(#${maskId})`} />
          <g ref={tipRef} opacity={0} className="will-change-transform">
            <circle ref={tipGlowRef} fill={`url(#${glowId})`} />
            <circle ref={tipCoreRef} fill="#ffd9bd" fillOpacity={0.9} />
          </g>
        </svg>

        <div className="relative">
          <header
            data-band
            className="flex min-h-[78svh] flex-col justify-center py-24"
          >
            <div className="relative max-w-2xl">
              <span
                className="pointer-events-none absolute -inset-x-10 -inset-y-14 bg-[radial-gradient(ellipse_at_center,rgba(247,238,226,0.94)_36%,rgba(247,238,226,0)_74%)]"
                aria-hidden="true"
              />
              <div className="relative">
                <Eyebrow>Put do punog kalendara</Eyebrow>
                <TitleH2
                  id="path-title"
                  className="mt-8 max-w-[13ch] text-[clamp(2.9rem,6.4vw,6.2rem)] font-semibold leading-[0.92] tracking-[-0.06em] text-[#183126]"
                >
                  Od prvog klika
                  <span className="block font-normal italic text-[#d86f3d]">
                    do punog kalendara.
                  </span>
                </TitleH2>
                <p className="mt-8 max-w-[42ch] text-[15px] leading-[1.8] text-[#183126]/55">
                  Pet koraka, jedan potez. Krenite skrolati — ostatak crta sam.
                </p>
              </div>
            </div>
          </header>

          {chapters.map(
            ({ number, label, title, accent, lead, meta, side, focus }) => (
              <article
                key={number}
                data-band
                data-chapter
                data-drift={side === "left" ? -64 : side === "right" ? 64 : 0}
                aria-label={`${number} — ${label}`}
                className={cn(
                  "relative flex min-h-svh items-center py-24",
                  side === "left" && "justify-start",
                  side === "right" && "justify-end",
                  side === "center" && "justify-center",
                )}
              >
                <span
                  data-focus
                  className="pointer-events-none absolute inset-x-0 block h-px"
                  style={{ top: `${focus * 100}%` }}
                  aria-hidden="true"
                />

                <div
                  data-block
                  className={cn(
                    "relative",
                    side === "center"
                      ? "max-w-[46rem] text-center"
                      : "max-w-[34rem]",
                    side === "right" && "text-right",
                  )}
                >
                  {/* The scrim is a sibling before the copy rather than a
                      negative z-index, so it never falls behind the drawing
                      when the block happens to carry no transform. */}
                  <span
                    className="pointer-events-none absolute -inset-x-12 -inset-y-16 bg-[radial-gradient(ellipse_at_center,rgba(247,238,226,0.95)_34%,rgba(247,238,226,0)_72%)]"
                    aria-hidden="true"
                  />

                  <span
                    data-mark
                    className={cn(
                      "pointer-events-none absolute -top-[0.34em] select-none text-[clamp(8rem,20vw,17rem)] font-semibold leading-none tracking-[-0.06em] text-transparent",
                      side === "left" && "-left-[0.08em]",
                      side === "right" && "-right-[0.08em]",
                      side === "center" && "left-1/2 -translate-x-1/2",
                    )}
                    style={{ WebkitTextStroke: "1.5px rgba(24,49,38,0.12)" }}
                    aria-hidden="true"
                  >
                    {number}
                  </span>

                  <div className="relative">
                    <div
                      className={cn(
                        "flex items-center gap-4",
                        side === "right" && "justify-end",
                        side === "center" && "justify-center",
                      )}
                    >
                      <span
                        data-soft
                        className="font-mono text-xs tracking-[0.22em] text-[#d86f3d]"
                      >
                        {number}
                      </span>
                      <span
                        data-soft
                        className="h-px w-10 bg-[#183126]/25"
                        aria-hidden="true"
                      />
                      <span
                        data-soft
                        className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#183126]/45"
                      >
                        {label}
                      </span>
                    </div>

                    <h3 className="mt-8 text-[clamp(2.9rem,7.2vw,6.6rem)] font-semibold leading-[0.94] tracking-[-0.062em] text-[#183126]">
                      <span className="-my-[0.14em] block overflow-hidden py-[0.14em]">
                        <span data-roll className="block">
                          {title}
                        </span>
                      </span>
                      <span className="-my-[0.14em] block overflow-hidden py-[0.14em]">
                        <span
                          data-roll
                          className="block font-normal italic text-[#d86f3d]"
                        >
                          {accent}
                        </span>
                      </span>
                    </h3>

                    <p
                      data-soft
                      className={cn(
                        "mt-8 max-w-[44ch] text-[15px] leading-[1.8] text-[#183126]/55 sm:text-base",
                        side === "right" && "ml-auto",
                        side === "center" && "mx-auto",
                      )}
                    >
                      {lead}
                    </p>

                    <ul
                      data-soft
                      className={cn(
                        "mt-9 flex flex-wrap gap-2",
                        side === "right" && "justify-end",
                        side === "center" && "justify-center",
                      )}
                    >
                      {meta.map((item) => (
                        <li
                          key={item}
                          className="border-[#183126]/12 rounded-full border bg-white/50 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.15em] text-[#183126]/50 backdrop-blur-sm"
                        >
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </article>
            ),
          )}
        </div>
      </div>
    </section>
  );
};

export default SvgLine;
