import type { OnlineBookingSlotMode } from "~/lib/scheduling/slotRanking";

/** Shared by the form and the settings overview, so both name a mode the same. */
export const SLOT_MODE_OPTIONS: {
  value: OnlineBookingSlotMode;
  title: string;
  description: string;
  recommended?: boolean;
}[] = [
  {
    value: "ALL",
    title: "Svi dostupni termini",
    description:
      "Kupci vide svaki mogući početak termina. Najbolje za nove lokacije i dane s manjom potražnjom.",
  },
  {
    value: "REDUCE_GAPS",
    title: "Prvo preporuči bolje termine",
    description:
      "Termini koji ostavljaju manje teško iskoristivih praznina prikazuju se prvi, a kupac i dalje može otvoriti sva vremena.",
    recommended: true,
  },
  {
    value: "ELIMINATE_GAPS",
    title: "Samo termini uz postojeće obveze",
    description:
      "Online se nude termini neposredno prije ili poslije postojećeg termina, pauze ili odsutnosti. U odvojenom praznom dijelu smjene nude se sva vremena.",
  },
];
