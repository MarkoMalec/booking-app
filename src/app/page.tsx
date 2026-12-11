import { Header } from "~/components/landing/header";
import { BigFooter } from "~/components/landing/big-footer";
import { DayFlow } from "~/components/landing/day-flow";
import { FinalCall } from "~/components/landing/final-call";
import { Manifesto } from "~/components/landing/manifesto";
import { RhythmChapters } from "~/components/landing/rhythm-chapters";
import { ScheduleCinema } from "~/components/landing/schedule-cinema";
import { SlothSearchHero } from "~/components/landing/sloth-search-hero";
import { TempoMarquee } from "~/components/landing/tempo-marquee";
import { WorkflowUSP } from "~/components/landing/usp-section";

export default function ProductLandingPage() {
  return (
    <>
      <Header />
      {/* portal-theme: the search dialog is portalled to <body> and reads these colors. */}
      <main className="landing-page portal-theme min-h-screen overflow-x-clip">
        <SlothSearchHero />
        <TempoMarquee />
        <ScheduleCinema />
        <RhythmChapters />
        <DayFlow />
        <Manifesto />
        <WorkflowUSP />
        <FinalCall />
        <BigFooter />
      </main>
    </>
  );
}
