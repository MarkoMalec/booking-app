import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { Button } from "~/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { PLANS } from "~/lib/billing/plans";

function Register() {
  return (
    <Button
      className="rounded-full"
      size="lg"
      nativeButton={false}
      render={<Link href="/registracija" />}
    >
      Isprobajte besplatno
      <ArrowUpRight aria-hidden="true" />
    </Button>
  );
}

function Plans() {
  return (
    <Dialog>
      <DialogTrigger
        render={<Button className="rounded-full" size="lg" variant="outline" />}
      >
        Usporedite planove
      </DialogTrigger>
      <DialogContent className="max-h-[90svh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Planovi za vaš salon</DialogTitle>
          <DialogDescription>
            Počnite s besplatnim demo računom. Svi plaćeni planovi uključuju
            online rezervacije, e-mail obavijesti i listu čekanja.
          </DialogDescription>
        </DialogHeader>
        <dl className="divide-y">
          {Object.values(PLANS).map(({ key, name, limits, pricePerMonth }) => (
            <div
              key={key}
              className="flex items-center justify-between gap-3 py-3"
            >
              <dt>
                <strong className="block">{name}</strong>
                <span className="text-muted-foreground">
                  {limits.locations === null ? (
                    "Neograničeno lokacija i djelatnika"
                  ) : (
                    <>
                      {limits.locations === 1
                        ? "1 lokacija"
                        : `Do ${limits.locations} lokacije`}{" "}
                      · do {limits.workers} djelatnika
                    </>
                  )}
                  {limits.appointments &&
                    ` · do ${limits.appointments} termina`}
                </span>
              </dt>
              <dd className="shrink-0 font-semibold">
                {pricePerMonth} € / mj.
              </dd>
            </div>
          ))}
        </dl>
        <Register />
      </DialogContent>
    </Dialog>
  );
}

export function FinalCall() {
  return (
    <section
      id="planovi"
      aria-labelledby="cta-title"
      className="relative isolate mx-2 mt-20 scroll-mt-24 overflow-hidden rounded-[2.5rem] bg-linear-to-br from-[#ffe5c4] via-[#ffc58f] to-[#e47c46] text-[#183126] sm:mx-4 sm:mt-28 sm:rounded-[4rem]"
    >
      <div className="mx-auto grid max-w-[90rem] items-center px-6 md:grid-cols-[57%_43%] md:px-[5%]">
        <div className="relative z-10 pt-12 text-center md:py-[clamp(4rem,7vw,8rem)] md:text-left">
          <h2
            id="cta-title"
            className="text-[clamp(2rem,9.5vw,4rem)] leading-[1.01] font-semibold tracking-[-0.06em] md:text-[min(5.1vw,5.25rem)]"
          >
            Vi vodite salon.
            <em className="block font-normal">Sloth vodi raspored.</em>
          </h2>
          <p className="mx-auto mt-5 max-w-[38ch] text-base leading-relaxed text-pretty md:mx-0 lg:text-xl">
            Dodajte usluge, složite smjene i upišite prvi termin. U besplatnom
            demo računu imate mjesta za {PLANS.demo.limits.appointments}{" "}
            termina.
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 min-[450px]:flex-row md:justify-start">
            <Register />
            <Plans />
          </div>
        </div>
        <div
          aria-hidden="true"
          className="relative mx-auto mt-8 aspect-[1.45] w-full max-w-[26rem] self-end md:mt-0 md:aspect-auto md:h-full md:max-w-none"
        >
          <div className="absolute top-0 left-1/2 aspect-square w-[106%] -translate-x-1/2 rounded-full bg-[#fff0ce] shadow-[0_0_90px_#ffde98] md:top-[12%]">
            <svg
              viewBox="0 0 400 400"
              className="size-full"
              fill="none"
              stroke="#af552d"
              strokeLinecap="round"
            >
              {Array.from({ length: 60 }, (_, i) => (
                <path
                  key={i}
                  transform={`rotate(${i * 6} 200 200)`}
                  d={i % 5 ? "M200 12v5" : "M200 12v14"}
                  strokeWidth={i % 5 ? 1 : 3}
                  opacity={i % 5 ? 0.4 : 0.85}
                />
              ))}
            </svg>
          </div>
          <Image
            src="/assets/sloth-motion/40.webp"
            alt=""
            width={1280}
            height={1920}
            sizes="(min-width: 768px) 32vw, 72vw"
            className="absolute top-[4%] left-1/2 w-[82%] -translate-x-1/2 md:top-[14%] md:w-[85%]"
          />
        </div>
      </div>
    </section>
  );
}
