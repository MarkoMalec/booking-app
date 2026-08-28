import { Header } from "~/components/landing/header";
import { LandingContent } from "~/components/landing/landing-content";
import { SlothHero } from "~/components/landing/sloth-hero";
import SvgLine from "~/components/landing/svg-line";

export default function ProductLandingPage() {
  return (
    <>
      <Header />
      <main className="landing-page min-h-screen">
        <SlothHero />
        <LandingContent />
        <SvgLine />
      </main>
    </>
  );
}
