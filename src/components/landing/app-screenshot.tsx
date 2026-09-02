import Image from "next/image";

/* ------------------------------------------------------------------ */
/*  Real in-app screenshots used across the landing page              */
/* ------------------------------------------------------------------ */

/** Every screenshot is captured at the same viewport, so the ratio is shared. */
const SCREENSHOT_WIDTH = 3200;
const SCREENSHOT_HEIGHT = 1840;

const SCREENSHOT_DIR = "/assets/in-app-screenshots";

export const appScreenshots = {
  calendarWeek: {
    src: `${SCREENSHOT_DIR}/calendar-week-team.png`,
    alt: "Tjedni kalendar termina u aplikaciji, s odvojenim stupcima za svakog djelatnika.",
  },
  bookingForm: {
    src: `${SCREENSHOT_DIR}/booking-form-branding.png`,
    alt: "Postavke izgleda booking forme s pregledom uživo javne stranice za rezervacije.",
  },
  shiftPlanner: {
    src: `${SCREENSHOT_DIR}/shift-planner-week.png`,
    alt: "Planer smjena s tjednim rasporedom djelatnika po jutarnjim, međusmjenama i popodnevnim smjenama.",
  },
  clients: {
    src: `${SCREENSHOT_DIR}/clients-directory.png`,
    alt: "Imenik klijenata s kontaktima, brojem termina i sljedećim rezerviranim terminom.",
  },
} as const;

export function AppScreenshot({
  src,
  alt,
  sizes,
  priority = false,
}: {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
}) {
  return (
    <Image
      src={src}
      alt={alt}
      width={SCREENSHOT_WIDTH}
      height={SCREENSHOT_HEIGHT}
      sizes={sizes}
      priority={priority}
      className="h-auto w-full select-none"
    />
  );
}
