import { MousePointer2, WandSparkles, CalendarCheck2 } from "lucide-react";

export function WorkflowUSP() {
  return (
    <section
      aria-labelledby="workflow-title"
      className="relative"
    >
      <div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[40rem] w-[40rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#9ab9ae]/20 blur-[110px]"
        aria-hidden="true"
      />

      <div className="container relative">

        <div className="relative mx-auto mt-20 max-w-6xl sm:mt-28 lg:min-h-[420px]">
          <svg
            viewBox="0 0 1100 320"
            fill="none"
            className="pointer-events-none absolute inset-x-0 top-4 hidden h-[320px] w-full lg:block"
            aria-hidden="true"
          >
            <path
              d="M70 170C210 40 360 38 510 172C665 310 820 294 1030 116"
              stroke="rgba(24,49,38,0.16)"
              strokeWidth="2"
              strokeDasharray="7 10"
            />
          </svg>

          <div className="grid gap-14 lg:grid-cols-3 lg:gap-20">
            {[
              {
                icon: MousePointer2,
                title: "Klijent bira",
                description: "Uslugu, djelatnika i vrijeme.",
                position: "lg:translate-y-20",
              },
              {
                icon: WandSparkles,
                title: "Sloth usklađuje",
                description: "Dostupnost se provjerava odmah.",
                position: "lg:translate-y-0",
              },
              {
                icon: CalendarCheck2,
                title: "Termin je spreman",
                description: "Tim ga vidi u svom rasporedu.",
                position: "lg:translate-y-28",
              },
            ].map(({ icon: Icon, title, description, position }, index) => (
              <div
                key={title}
                className={`relative flex gap-5 lg:block ${position}`}
              >
                <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] border border-[#183126]/10 bg-[#f3ecdd]/75 text-[#183126] shadow-[0_18px_50px_rgba(24,49,38,0.1)] backdrop-blur-xl lg:h-20 lg:w-20 lg:rounded-[1.75rem]">
                  <Icon
                    className="h-6 w-6 lg:h-7 lg:w-7"
                    strokeWidth={1.5}
                    aria-hidden="true"
                  />
                </span>
                <div className="pt-1 lg:pt-0">
                  <h3 className="text-2xl font-semibold tracking-[-0.04em] text-[#183126] lg:mt-7">
                    {title}
                  </h3>
                  <p className="mt-2 max-w-[16rem] leading-7 text-[#183126]/55">
                    {description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
