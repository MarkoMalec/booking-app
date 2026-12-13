import {
  BriefcaseBusiness,
  CalendarClock,
  CalendarDays,
  CalendarOff,
  CalendarX2,
  ClipboardList,
  Code2,
  ContactRound,
  Hourglass,
  KeyRound,
  LayoutDashboard,
  Mail,
  MailWarning,
  MapPinned,
  Palette,
  Repeat2,
  Scissors,
  Send,
  Settings2,
  Sparkles,
  UsersRound,
  Wand2,
  type LucideIcon,
} from "lucide-react";
import { resolveActiveNavUrl } from "./routes";

/**
 * Every place in the dashboard, described once.
 *
 * The sidebar, the settings hub, the breadcrumbs and the command palette were
 * each carrying their own copy of the menu, which is why they had drifted:
 * three different names for the same screen and a settings card pointing at an
 * anchor that no longer existed. They all read this list now, so a route that
 * moves moves everywhere at once, and a destination that is invisible to a
 * receptionist is invisible in all four.
 */

/** What the signed-in person may reach, resolved once by the layout. */
export type NavCapabilities = {
  canManageTeam: boolean;
  canManageSchedules: boolean;
  canViewClients: boolean;
  canViewWaitlist: boolean;
  canViewNotifications: boolean;
  canManageSettings: boolean;
  canManageServices: boolean;
  canManageBusinessSettings: boolean;
  canManageLocations: boolean;
  canCreateLocations: boolean;
  canManagePermissions: boolean;
  canManageTransfers: boolean;
};

/**
 * The sidebar shows the first three groups. Everything in "postavke" sits
 * behind one Postavke entry and its own settings menu, grouped by section.
 */
export type NavGroupId = "rad" | "tim" | "ponuda" | "postavke";

export const NAV_GROUP_LABELS: Record<NavGroupId, string> = {
  rad: "Svakodnevni rad",
  tim: "Tim",
  ponuda: "Ponuda",
  postavke: "Postavke",
};

export type SettingsSectionId = "poslovanje" | "lokacije" | "poruke" | "online";

export const SETTINGS_SECTION_LABELS: Record<SettingsSectionId, string> = {
  poslovanje: "Poslovanje",
  lokacije: "Lokacije",
  poruke: "Klijenti i poruke",
  online: "Online rezervacije",
};

export type AdminDestination = {
  id: string;
  label: string;
  /** For the phone navigation island, where a tab is ~70px wide. */
  shortLabel?: string;
  /** Relative to `/admin/{business}/{location}`; "" is the overview. */
  path: string;
  icon: LucideIcon;
  /** One line on the settings hub and under the palette entry. */
  description: string;
  group: NavGroupId;
  /** Where a "postavke" destination sits in the settings menu. */
  section?: SettingsSectionId;
  visible: (capabilities: NavCapabilities) => boolean;
  /**
   * Extra words the command palette should match — synonyms and the words
   * people actually use, so "cjenik" finds the service catalogue and
   * "raspored" finds the opening hours.
   */
  keywords?: string[];
  /** Real sub-pages of this destination, shown nested in the settings menu. */
  children?: Array<
    Omit<AdminDestination, "group" | "section" | "visible" | "children">
  >;
};

const ownerOnly = (capabilities: NavCapabilities) =>
  capabilities.canManageBusinessSettings;

export const ADMIN_DESTINATIONS: AdminDestination[] = [
  {
    id: "overview",
    label: "Pregled",
    path: "",
    icon: LayoutDashboard,
    description: "Dan koji je pred vama i ono što traži vašu pažnju.",
    group: "rad",
    visible: () => true,
    keywords: ["dashboard", "početna", "home"],
  },
  {
    id: "calendar",
    label: "Kalendar",
    path: "termini/kalendar",
    icon: CalendarDays,
    description: "Termini po djelatnicima, s pomicanjem i dodavanjem.",
    group: "rad",
    visible: () => true,
    keywords: ["termini", "raspored dana", "booking"],
  },
  {
    id: "waitlist",
    label: "Lista čekanja",
    shortLabel: "Čekanje",
    path: "lista-cekanja",
    icon: Hourglass,
    description: "Tko čeka termin i kome je ponuda već poslana.",
    group: "rad",
    visible: (capabilities) => capabilities.canViewWaitlist,
    keywords: ["čekanje", "waitlist", "ponude"],
  },
  {
    id: "clients",
    label: "Klijenti",
    path: "klijenti",
    icon: ContactRound,
    description: "Kartoteka klijenata, povijest termina i bilješke.",
    group: "rad",
    visible: (capabilities) => capabilities.canViewClients,
    keywords: ["kupci", "kartoteka", "kontakti"],
  },
  {
    // Sits with the daily work rather than in Postavke: an undelivered message
    // is something to act on today, not a setting to revisit.
    id: "notifications",
    label: "Obavijesti",
    path: "obavijesti",
    icon: MailWarning,
    description: "Poruke koje nisu isporučene i zahtijevaju vašu reakciju.",
    group: "rad",
    visible: (capabilities) => capabilities.canViewNotifications,
    keywords: ["greške", "neisporučeno", "e-mail"],
  },

  {
    id: "workers",
    label: "Djelatnici",
    path: "djelatnici",
    icon: UsersRound,
    description: "Profili, usluge, individualno trajanje i rasporedi.",
    group: "tim",
    visible: (capabilities) => capabilities.canManageTeam,
    keywords: ["zaposlenici", "tim", "osoblje"],
  },
  {
    id: "shifts",
    label: "Planer smjena",
    path: "smjene",
    icon: CalendarClock,
    description: "Tko radi kada: smjene po danima, odsutnosti i pokrivenost.",
    group: "tim",
    visible: (capabilities) => capabilities.canManageSchedules,
    keywords: ["smjene", "shift", "planer", "predložak", "predlošci"],
  },
  {
    id: "absences",
    label: "Odsutnosti",
    path: "odsutnosti",
    icon: CalendarOff,
    description: "Godišnji odmori, bolovanja i ostala izbivanja.",
    group: "tim",
    visible: (capabilities) => capabilities.canManageSchedules,
    keywords: ["godišnji", "bolovanje", "izostanak"],
  },
  {
    id: "transfers",
    label: "Transferi",
    path: "transferi",
    icon: Repeat2,
    description: "Privremeni rad djelatnika na drugoj lokaciji.",
    group: "tim",
    visible: (capabilities) => capabilities.canManageTransfers,
    keywords: ["posudba", "druga lokacija"],
  },

  {
    id: "locations",
    label: "Lokacije",
    path: "postavke/lokacije",
    icon: MapPinned,
    description: "Fizičke lokacije, kontaktni podaci i javne rezervacije.",
    group: "postavke",
    section: "lokacije",
    visible: (capabilities) => capabilities.canManageLocations,
    keywords: ["poslovnice", "adrese"],
  },
  {
    id: "services",
    label: "Usluge i kategorije",
    path: "usluge",
    icon: Scissors,
    description: "Katalog, cijene, trajanje i dostupnost po lokaciji.",
    group: "ponuda",
    visible: (capabilities) =>
      capabilities.canManageServices || capabilities.canManageBusinessSettings,
    keywords: ["cjenik", "usluge", "kategorije", "trajanje"],
  },
  {
    id: "location-settings",
    label: "Postavke lokacije",
    // The section index, not its first page: a parent entry that shares a URL
    // with one of its children would light up twice.
    path: "postavke/lokacija",
    icon: CalendarClock,
    description:
      "Kada je lokacija otvorena, što se smije rezervirati i što kad se termin oslobodi.",
    group: "postavke",
    section: "lokacije",
    visible: (capabilities) => capabilities.canManageSettings,
    keywords: ["raspored", "radno vrijeme", "otvoreno", "praznici"],
    children: [
      {
        id: "location-info",
        label: "Podaci i kontakt",
        path: "postavke/lokacija/podaci",
        icon: MapPinned,
        description: "Naziv, adresa, kontakt i online rezervacije lokacije.",
        keywords: ["adresa", "telefon", "arhiviraj"],
      },
      {
        id: "location-hours",
        label: "Radno vrijeme",
        path: "postavke/lokacija/radno-vrijeme",
        icon: CalendarClock,
        description:
          "Kada je lokacija otvorena. Smjene i online termini drže se ovog vremena.",
        keywords: ["otvaranje", "zatvaranje", "praznik", "zona"],
      },
      {
        id: "location-rules",
        label: "Pravila rezervacija",
        path: "postavke/lokacija/pravila",
        icon: ClipboardList,
        description:
          "Koliko unaprijed, koliko prije termina i više usluga odjednom.",
        keywords: ["horizont", "najava", "razmak", "više usluga"],
      },
      {
        id: "location-slots",
        label: "Ponuda termina",
        path: "postavke/lokacija/ponuda-termina",
        icon: Wand2,
        description: "Koje termine kupac vidi u javnom obrascu.",
        keywords: ["optimizacija", "praznine", "gap"],
      },
      {
        id: "location-cancellation",
        label: "Otkazivanje",
        path: "postavke/lokacija/otkazivanje",
        icon: CalendarX2,
        description: "Smije li klijent sam otkazati i do kada.",
        keywords: ["otkaz", "cancel", "rok"],
      },
      {
        id: "location-waitlist",
        label: "Pravila liste čekanja",
        path: "postavke/lokacija/lista-cekanja",
        icon: Hourglass,
        description: "Uključivanje, način obavještavanja i rok za odgovor.",
        keywords: ["waitlist", "ponuda termina", "rok"],
      },
    ],
  },

  {
    id: "booking-appearance",
    label: "Izgled forme",
    path: "postavke/booking",
    icon: Palette,
    description: "Boje, obrubi, tipografija i prikaz javne rezervacije.",
    group: "postavke",
    section: "online",
    visible: ownerOnly,
    keywords: ["dizajn", "boje", "javna forma"],
  },
  {
    id: "widget",
    label: "Instalacija widgeta",
    path: "postavke/widget",
    icon: Code2,
    description: "Gotov kod za WordPress ili vlastitu web stranicu.",
    group: "postavke",
    section: "online",
    visible: ownerOnly,
    keywords: ["embed", "wordpress", "kod", "iframe"],
  },

  {
    id: "business-profile",
    label: "Podaci o poslovanju",
    path: "postavke/poslovanje",
    icon: BriefcaseBusiness,
    description: "Naziv, pravni podaci, kontakt, adresa i valuta.",
    group: "postavke",
    visible: ownerOnly,
    keywords: ["oib", "tvrtka", "račun", "valuta"],
    section: "poslovanje",
  },
  {
    id: "brand",
    label: "Brend",
    path: "postavke/poslovanje/brend",
    icon: Sparkles,
    description: "Logotip, boje i font za e-mail poruke i online formu.",
    group: "postavke",
    section: "poslovanje",
    visible: ownerOnly,
    keywords: ["identitet", "logo", "boje"],
  },
  {
    id: "email",
    label: "E-mail poruke",
    path: "postavke/poslovanje/poruke",
    icon: Mail,
    description:
      "Što sustav šalje klijentima, kako te poruke izgledaju i kada odlaze.",
    group: "postavke",
    visible: ownerOnly,
    keywords: ["predlošci", "email", "podsjetnik", "potvrda"],
    section: "poruke",
    children: [
      {
        id: "email-automation",
        label: "Automatske poruke",
        path: "postavke/poslovanje/poruke/automatizacija",
        icon: Send,
        description: "Što sustav šalje sam i koliko prije termina.",
        keywords: ["podsjetnik", "automatika", "slanje"],
      },
      {
        id: "email-templates",
        label: "Tekst poruka",
        path: "postavke/poslovanje/poruke/predlosci",
        icon: Mail,
        description: "Raspored svake pojedine poruke.",
        keywords: ["layout", "predložak"],
      },
      {
        id: "email-appearance",
        label: "Izgled",
        path: "postavke/poslovanje/poruke/izgled",
        icon: Palette,
        description: "Logotip, boje, tipografija i podnožje poruka.",
        keywords: ["boje", "font", "logo"],
      },
    ],
  },
  {
    id: "permissions",
    label: "Uloge i ovlasti",
    path: "postavke/ovlasti",
    icon: KeyRound,
    description: "Tko što smije vidjeti i mijenjati, po lokaciji i po članu.",
    group: "postavke",
    section: "poslovanje",
    visible: (capabilities) => capabilities.canManagePermissions,
    keywords: ["prava", "role", "dozvole"],
  },
  {
    id: "all-settings",
    label: "Sve postavke",
    path: "postavke",
    icon: Settings2,
    description: "Popis svih postavki koje smijete uređivati.",
    group: "postavke",
    visible: (capabilities) =>
      capabilities.canManageSettings ||
      capabilities.canManageServices ||
      capabilities.canManageBusinessSettings ||
      capabilities.canManageTeam,
    keywords: ["settings", "konfiguracija"],
  },
];

/**
 * The phone navigation island: the first four of these that the person can
 * open become its tabs, in this order; everything else sits behind "Više".
 */
export const MOBILE_TAB_IDS = [
  "overview",
  "calendar",
  "clients",
  "waitlist",
  "workers",
  "services",
];
export const MOBILE_TAB_COUNT = 4;

/** The destinations one person can actually open, grouped for a menu. */
export function visibleNavGroups(capabilities: NavCapabilities) {
  const order: NavGroupId[] = ["rad", "tim", "ponuda", "postavke"];
  return order
    .map((id) => ({
      id,
      label: NAV_GROUP_LABELS[id],
      destinations: ADMIN_DESTINATIONS.filter(
        (destination) =>
          destination.group === id && destination.visible(capabilities),
      ),
    }))
    .filter((group) => group.destinations.length > 0);
}

/** Every destination and settings sub-page, flattened with its owner. */
const ALL_PAGES = ADMIN_DESTINATIONS.flatMap((destination) => [
  { destination, page: destination },
  ...(destination.children ?? []).map((page) => ({ destination, page })),
]);

export function destinationById(id: string) {
  const match = ALL_PAGES.find(({ page }) => page.id === id);
  if (!match) throw new Error(`Unknown admin destination: ${id}`);
  return match;
}

/**
 * The page a route path (relative to the location, no leading slash) belongs
 * to: the most specific registry entry, so a detail page resolves to its list.
 */
export function destinationForPath(path: string) {
  const url = resolveActiveNavUrl(
    `/${path}`,
    "",
    ALL_PAGES.map(({ page }) => `/${page.path}`),
  );
  return ALL_PAGES.find(({ page }) => `/${page.path}` === url) ?? null;
}

/** The eyebrow above a page title: its sidebar group, or settings section. */
export function destinationEyebrow(destination: AdminDestination) {
  return destination.section
    ? `${NAV_GROUP_LABELS.postavke} · ${SETTINGS_SECTION_LABELS[destination.section]}`
    : NAV_GROUP_LABELS[destination.group];
}
