import { SlothHero } from "~/components/landing/sloth-hero";

const SLOTH_4K_FRAME_RATE = 30;
const SLOTH_4K_FRAME_COUNT = 224;

const SLOTH_4K_SOURCES = [
  {
    src: "/assets/videos/sloth-4k-30-web.mp4",
    type: 'video/mp4; codecs="avc1.640033"',
  },
  {
    src: "/assets/videos/sloth-4k-30-web.webm",
    type: 'video/webm; codecs="vp9"',
  },
] as const;

export function SlothHeroNew() {
  return (
    <SlothHero
      frameRate={SLOTH_4K_FRAME_RATE}
      frameCount={SLOTH_4K_FRAME_COUNT}
      sourceWidth={3840}
      sourceHeight={2160}
      slothHeadY={500}
      posterSrc="/assets/sloth-poses/sloth-4k-30-poster.jpg"
      videoSources={SLOTH_4K_SOURCES}
    />
  );
}
