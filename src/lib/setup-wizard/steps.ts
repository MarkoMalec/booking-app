/**
 * The setup guide, described once.
 *
 * Everything about a step that both the server (which decides whether it is
 * already done) and the browser (which draws it) need to agree on lives here,
 * in plain data with no Prisma and no React. Adding a step to the guide is
 * meant to be: add an entry below, add its `done` rule in `status.ts`, add its
 * panel in `components/setup-wizard/steps`. Nothing else in the app has to
 * learn about it.
 */

export const SETUP_STEP_IDS = [
  "dobrodoslica",
  "radno-vrijeme",
  "usluge",
  "djelatnici",
  "usluge-djelatnika",
  "smjene",
  "kontakt",
  "izgled",
  "objava",
] as const;

export type SetupStepId = (typeof SETUP_STEP_IDS)[number];

export type SetupStepKind =
  /** Opening screen: nothing to fill in, nothing to skip. */
  | "INTRO"
  /** Bookings are impossible until this is done. Cannot be skipped away. */
  | "REQUIRED"
  /** Strongly advised, but a business can trade without it. */
  | "RECOMMENDED"
  /** Closing screen: the payoff, and the button that ends the guide. */
  | "OUTRO";

export type SetupStep = {
  id: SetupStepId;
  kind: SetupStepKind;
  /** Short label for the step rail. */
  navTitle: string;
  /** Full heading on the step itself. */
  title: string;
  /** One sentence, in plain language, saying why this step exists. */
  subtitle: string;
  /**
   * Where the same setting lives in the dashboard once the guide is gone.
   * `path` is relative to `/admin/{business}/{location}`.
   */
  where: { label: string; path: string };
  /** Shown under the step heading when the step is not done yet. */
  helper?: string;
};

export const SETUP_STEPS: readonly SetupStep[] = [
  {
    id: "dobrodoslica",
    kind: "INTRO",
    navTitle: "Dobro došli",
    title: "Postavimo vaš račun zajedno",
    subtitle:
      "Nekoliko kratkih koraka i moći ćete primati rezervacije. Ne morate ništa znati unaprijed.",
    where: { label: "Pregled", path: "" },
  },
  {
    id: "radno-vrijeme",
    kind: "REQUIRED",
    navTitle: "Radno vrijeme",
    title: "Kada ste otvoreni?",
    subtitle:
      "Termini se nude samo unutar radnog vremena. Bez toga klijenti ne vide nijedan slobodan termin.",
    helper:
      "Označite dane u kojima radite i upišite od kada do kada. Kasnije to mijenjate kad god želite.",
    where: {
      label: "Postavke → Radno vrijeme i dostupnost",
      path: "postavke/lokacija/radno-vrijeme",
    },
  },
  {
    id: "usluge",
    kind: "REQUIRED",
    navTitle: "Usluge",
    title: "Što nudite klijentima?",
    subtitle:
      "Usluga je ono što klijent bira pri rezervaciji. Trajanje usluge određuje koliko termin traje.",
    helper:
      "Dovoljna je jedna usluga za početak. Ostale dodajte kad god poželite.",
    where: {
      label: "Postavke → Usluge i kategorije",
      path: "postavke/poslovanje/usluge",
    },
  },
  {
    id: "djelatnici",
    kind: "REQUIRED",
    navTitle: "Djelatnici",
    title: "Tko obavlja usluge?",
    subtitle:
      "Svaki termin pripada jednoj osobi. Ako radite sami, dodajte sebe — to je jedan klik.",
    helper:
      "Radite sami? Dodajte sebe. Imate tim? Otvorite račun svakom članu kako bi mogli vidjeti svoje termine.",
    where: { label: "Tim → Djelatnici", path: "djelatnici" },
  },
  {
    id: "usluge-djelatnika",
    kind: "REQUIRED",
    navTitle: "Tko radi što",
    title: "Tko radi koju uslugu?",
    subtitle:
      "Klijent može rezervirati uslugu samo kod osobe koja je obavlja. Označite usluge za svakog djelatnika.",
    helper: "Ako svi rade sve, upotrijebite „Označi sve” pokraj imena.",
    where: {
      label: "Djelatnici → odaberite osobu → Usluge",
      path: "djelatnici",
    },
  },
  {
    id: "smjene",
    kind: "REQUIRED",
    navTitle: "Smjene",
    title: "Kada tko radi?",
    subtitle:
      "Ovo je posljednji uvjet za online rezervacije: klijent vidi termin samo kad je djelatnik u smjeni.",
    helper:
      "Najbrže je preuzeti radno vrijeme lokacije i onda samo popraviti dane koji se razlikuju.",
    where: {
      label: "Tim → Planer smjena",
      path: "smjene",
    },
  },
  {
    id: "kontakt",
    kind: "RECOMMENDED",
    navTitle: "Kontakt",
    title: "Kako vas klijenti kontaktiraju?",
    subtitle:
      "Ovi podaci stoje u potvrdama termina koje klijenti dobivaju e-mailom.",
    helper: "Preporučeno, ali možete i preskočiti i vratiti se kasnije.",
    where: {
      label: "Postavke → Podaci o poslovanju",
      path: "postavke/poslovanje",
    },
  },
  {
    id: "izgled",
    kind: "RECOMMENDED",
    navTitle: "Vaš izgled",
    title: "Vaše boje i logotip",
    subtitle:
      "Boje i logotip koriste se u e-mail porukama koje vaši klijenti dobivaju.",
    helper: "Preporučeno, ali možete i preskočiti i vratiti se kasnije.",
    where: {
      label: "Postavke → Identitet",
      path: "postavke/poslovanje/identitet",
    },
  },
  {
    id: "objava",
    kind: "OUTRO",
    navTitle: "Gotovo",
    title: "Spremni ste za rezervacije",
    subtitle:
      "Podijelite svoju poveznicu i klijenti mogu rezervirati sami, danonoćno.",
    where: {
      label: "Postavke → Instalacija booking widgeta",
      path: "postavke/widget",
    },
  },
] as const;

export function isSetupStepId(value: string): value is SetupStepId {
  return SETUP_STEPS.some((step) => step.id === value);
}

/**
 * Whether a step carries work, as opposed to being the guide's own opening or
 * closing screen. Progress, ticks and "skipped" badges all key off this.
 */
export function isTaskStep(step: SetupStep): boolean {
  return step.kind === "REQUIRED" || step.kind === "RECOMMENDED";
}

/** Only tasks can be passed over; an intro or outro has nothing to skip. */
export function isSkippable(step: SetupStep): boolean {
  return step.kind === "RECOMMENDED";
}

/** The steps progress is measured against; the intro and outro are chrome. */
export const SETUP_TASK_STEPS = SETUP_STEPS.filter(isTaskStep);
