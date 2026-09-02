import { Header } from "~/components/landing/header";
import { BigFooter } from "~/components/landing/big-footer";
import { DayFlow } from "~/components/landing/day-flow";
// import { BookingGrid } from "~/components/landing/booking-grid";
import { FinalCall } from "~/components/landing/final-call";
import { Manifesto } from "~/components/landing/manifesto";
import { RhythmChapters } from "~/components/landing/rhythm-chapters";
import { ScheduleCinema } from "~/components/landing/schedule-cinema";
import { SlothHero } from "~/components/landing/sloth-hero";
import { TempoMarquee } from "~/components/landing/tempo-marquee";
import { WorkflowUSP } from "~/components/landing/usp-section";
import SvgLine from "~/components/landing/svg-line";
// import { SlothHeroNew } from "~/components/landing/sloth-hero-new";

export default function ProductLandingPage() {
  return (
    <>
      <Header />
      <main className="landing-page min-h-screen overflow-x-clip">
        <SlothHero />
        {/* <SvgLine /> */}
        <div className="-mt-56">
        <TempoMarquee />
        </div>
        <ScheduleCinema />
        <RhythmChapters />
        {/* <BookingGrid /> */}
        <DayFlow />
        <Manifesto />
        <WorkflowUSP />
        <FinalCall />
        <BigFooter />
      </main>
    </>
  );
}
