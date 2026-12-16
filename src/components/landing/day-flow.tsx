"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";

import { Eyebrow } from "~/components/landing/eyebrow";
import { TitleH2 } from "~/components/ui/title-h2";

gsap.registerPlugin(useGSAP);

const dayEvents = [
  {
    time: "09:00",
    title: "Ana je već u rasporedu.",
    note: "Termin za gel nokte rezervirala je sinoć u 23:41, dok ste spavali.",
    drawing: (
      <>
        <path d="M12 61H88M24 70H76M39 79H61M28 61a22 22 0 0 1 44 0" />
        {[0, 30, 60, 90, 120, 150, 180].map((angle) => (
          <path
            key={angle}
            transform={`rotate(${angle} 50 61)`}
            d="M18 61H10"
          />
        ))}
      </>
    ),
    curve: "M20 0 C20 60 80 40 80 100",
    narrow: "M50 0 C50 42 5 54 50 100",
  },
  {
    time: "11:30",
    title: "Marko želi kao prošli put.",
    note: "U bilješkama s prošlog šišanja piše točno koliko skratiti sa strane.",
    drawing: (
      <>
        <circle cx="29" cy="71" r="11" />
        <circle cx="71" cy="71" r="11" />
        <path d="M37 63 77 17Q78 29 66 40L55 50M63 63 23 17Q22 29 34 40L45 50" />
      </>
    ),
    curve: "M80 0 C80 54 36 83 36 49 C36 21 78 54 20 100",
    narrow: "M50 0 C99 37 97 66 47 60 C-12 53 24 26 70 47 Q100 63 50 100",
  },
  {
    time: "14:00",
    title: "Iva stiže sat kasnije.",
    note: "Čim Iva pomakne termin, cijeli tim vidi promjenu u rasporedu.",
    drawing: (
      <path d="M21 45a30 30 0 0 1 55-10M76 18v18H58M79 55a30 30 0 0 1-55 10M24 82V64h18M50 34v17l11 6" />
    ),
    curve: "M20 0 C-8 43 80 47 80 100",
    narrow: "M50 0 C-2 34 5 70 50 100",
  },
  {
    time: "17:30",
    title: "Podsjetnici su poslani.",
    note: "Dok vi završavate tretman, klijentima stižu podsjetnici za sutra.",
    drawing: (
      <g transform="rotate(15 50 50)">
        <path d="M20 67Q29 59 29 43a21 21 0 0 1 42 0Q71 59 80 67ZM41 74q9 14 18 0M50 16v6M13 40q0-12 10-22M87 40q0-12-10-22" />
      </g>
    ),
    curve: "M80 0 C80 70 20 23 20 100",
    narrow: "M50 0 C99 30 96 65 50 100",
  },
  {
    time: "20:00",
    title: "Gasite svjetla.",
    note: "Salon je zatvoren, ali rezervacije su otvorene. Baš kao sinoć u 23:41.",
    drawing: (
      <path d="M49 18A33 33 0 1 0 82 59 30 30 0 0 1 49 18ZM69 14Q69 30 56 30Q69 30 69 44Q69 30 82 30Q69 30 69 14Z" />
    ),
  },
];

export function DayFlow() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        "(prefers-reduced-motion: no-preference) and (min-height: 680px) and (min-width: 350px)",
        () => {
          const section = rootRef.current!;
          const bridge = section.querySelector<SVGSVGElement>("[data-bridge]")!;
          const stamp =
            section.querySelector<HTMLElement>("[data-stamp]")!.parentElement!;
          const thread =
            section.previousElementSibling?.querySelector<SVGSVGElement>(
              "[data-thread]",
            );
          if (!thread) return;
          const connect = () => {
            const start = bridge.getBoundingClientRect();
            const end = stamp.getBoundingClientRect();
            const x = end.left + end.width / 2 - start.left;
            const h = end.top + end.height / 2 - start.top;
            const mid = start.width / 2;
            const bend = Math.min(mid * 0.44, 220);
            // Continue the upper cubic's final tangent in screen pixels.
            // Its last handle spans 120/300 of the width and 60/100 of the height.
            const upper = thread.getBoundingClientRect();
            const slope = (upper.width * 0.4) / (upper.height * 0.6);
            const reach = Math.min(h * 0.16, bend / slope);
            const turn = x < mid / 2 ? 0.65 : 0.7;
            bridge.setAttribute("height", String(h));
            bridge.firstElementChild!.setAttribute(
              "d",
              `M${mid + slope * 2} 2 C${mid - reach * slope} ${reach + 4} ${mid - bend * 1.5} ${h * 0.24} ${mid - bend} ${h * 0.4}
             S${mid + bend * 1.65} ${h * 0.56} ${mid + bend * 0.55} ${h * turn}
             S${x} ${h * 0.81} ${x} ${h}`,
            );
          };
          const resize = new ResizeObserver(connect);
          resize.observe(thread);
          resize.observe(section);
          resize.observe(stamp.closest("ol")!);
          connect();
          return () => {
            resize.disconnect();
            bridge.firstElementChild!.removeAttribute("d");
          };
        },
      );
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const list = rootRef.current?.querySelector("ol");
        if (!list) return;

        const rows = Array.from(list.children, (item) => ({
          ink: item.querySelector("[data-ink]"),
          stamp: gsap.from(item.querySelector("[data-stamp]"), {
            paused: true,
            scale: 0.74,
            rotation: -22,
            backgroundColor: "#e7dfd1",
            color: "#66776c",
            duration: 0.55,
            ease: "back.out(1.7)",
          }),
        }));

        // The pinned chapters above can shift this list after initial layout.
        // Measure once per scroll, using the equal-height grid as our ruler.
        const draw = () => {
          const { top, height } = list.getBoundingClientRect();
          const progress =
            (window.innerHeight * 0.62 - top) / (height / rows.length) - 0.5;
          rows.forEach(({ ink, stamp }, index) => {
            const offset = gsap.utils.clamp(0, 1, index + 1 - progress);
            ink?.setAttribute("stroke-dashoffset", String(offset));
            if (progress >= index - 0.06) stamp.play();
            else stamp.reverse();
          });
        };

        const observer = new IntersectionObserver(
          ([entry]) => {
            if (entry?.isIntersecting) {
              draw();
              window.addEventListener("scroll", draw, { passive: true });
              window.addEventListener("resize", draw);
            } else {
              window.removeEventListener("scroll", draw);
              window.removeEventListener("resize", draw);
            }
          },
          { rootMargin: "200px" },
        );
        observer.observe(list);
        return () => {
          observer.disconnect();
          window.removeEventListener("scroll", draw);
          window.removeEventListener("resize", draw);
          rows.forEach(({ ink }) => ink?.removeAttribute("stroke-dashoffset"));
        };
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  return (
    <section
      ref={rootRef}
      aria-labelledby="dayflow-title"
      className="relative isolate py-24 text-[#183126] sm:py-32"
    >
      <svg
        data-bridge
        aria-hidden="true"
        className="pointer-events-none absolute -top-5 left-0 -z-10 w-full overflow-visible [mask-image:linear-gradient(black,black_14%,#0002_32%,#0002_56%,black_75%)]"
      >
        <path
          fill="none"
          stroke="#d86f3d"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      <div className="container">
        <div className="text-center">
          <Eyebrow>Jedan dan uz sloth.</Eyebrow>
          <TitleH2
            id="dayflow-title"
            className="mt-7 text-[clamp(2.25rem,6vw,6.4rem)] leading-[0.98] font-semibold tracking-[-0.065em]"
          >
            Dok vi radite,
            <span className="block font-normal text-[#d86f3d] italic">
              raspored se slaže.
            </span>
          </TitleH2>
        </div>

        <ol className="isolate mx-auto mt-12 grid max-w-5xl auto-rows-fr md:mt-20">
          {dayEvents.map((event, index) => {
            const right = index % 2 === 0;
            return (
              <li
                key={event.time}
                data-day-event
                className="relative flex items-center py-9 md:py-14"
              >
                {event.curve && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute top-1/2 left-0 -z-10 h-full w-16 overflow-visible md:left-1/4 md:w-1/2"
                    fill="none"
                    strokeWidth="4"
                    strokeLinecap="round"
                  >
                    {["track", "ink"].map((layer) => (
                      <g
                        key={layer}
                        data-ink={layer === "ink" ? "" : undefined}
                        stroke={layer === "ink" ? "#d86f3d" : "#dfd6c6"}
                        strokeDasharray={layer === "ink" ? "1" : undefined}
                      >
                        <path
                          className="hidden md:block"
                          strokeWidth="1.6"
                          pathLength="1"
                          d={event.curve}
                        />
                        <path
                          className="md:hidden"
                          pathLength="1"
                          d={event.narrow}
                        />
                      </g>
                    ))}
                  </svg>
                )}
                <div
                  aria-hidden="true"
                  className={`absolute left-8 -translate-x-1/2 ${right ? "md:left-[35%]" : "md:left-[65%]"}`}
                >
                  <svg
                    data-stamp
                    viewBox="0 0 100 100"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className={`size-16 rounded-full p-2.5 ring-8 ring-[#f7eee2] md:size-28 md:p-5 ${index === 0 ? "bg-[#d86f3d] text-[#fff5e7]" : index === dayEvents.length - 1 ? "bg-[#183126] text-[#fff5e7]" : "bg-[#a9c8b9]"}`}
                  >
                    {event.drawing}
                  </svg>
                </div>
                <div
                  className={`pl-21 md:w-[48%] md:pl-0 ${right ? "md:ml-auto" : "md:text-right"}`}
                >
                  <time className="block text-[clamp(3.2rem,7vw,6.8rem)] leading-none font-medium tracking-[-0.08em] tabular-nums">
                    {event.time}
                  </time>
                  <h3 className="mt-3 text-xl font-semibold tracking-tight md:text-2xl">
                    {event.title}
                  </h3>
                  <p
                    className={`mt-2 max-w-[34ch] leading-relaxed text-pretty text-[#183126]/75 md:text-lg ${right ? "" : "md:ml-auto"}`}
                  >
                    {event.note}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
