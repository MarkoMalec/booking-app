import {
  appointmentsLabel,
  clientsLabel,
  plural,
  timeLabel,
} from "~/lib/dashboard/labels";
import type { AttentionItem, OverviewVisit } from "~/lib/dashboard/types";

/**
 * The queue of things the automation could not close on its own.
 *
 * Ordered by what costs money soonest: an unconfirmed arrival, then a promise
 * with a deadline, then the slower facts about the day. Anything the system
 * already handled belongs in the automation panel instead -- this list only
 * ever contains work for a person.
 */
export function buildAttentionItems({
  timezone,
  path,
  pendingConfirmation,
  pendingOffers,
  pendingTransfers,
  noShowVisits,
  unreachable,
  absences,
  waitlistOpen,
}: {
  timezone: string;
  path: (suffix: string) => string;
  pendingConfirmation: OverviewVisit[];
  pendingOffers: { expiresAt: Date }[];
  pendingTransfers: number;
  noShowVisits: OverviewVisit[];
  unreachable: OverviewVisit[];
  absences: { label: string }[];
  waitlistOpen: number;
}): AttentionItem[] {
  const items: AttentionItem[] = [];

  if (pendingConfirmation.length) {
    const first = pendingConfirmation[0]!;
    items.push({
      id: "pending",
      tone: "urgent",
      icon: "pending",
      count: pendingConfirmation.length,
      title: `${appointmentsLabel(pendingConfirmation.length)} čeka potvrdu`,
      detail: `Prvi je ${first.clientName} u ${timeLabel(first.startTime, timezone)}.`,
      href: path("termini/kalendar"),
      actionLabel: "Otvori kalendar",
    });
  }

  if (pendingOffers.length) {
    const count = pendingOffers.length;
    items.push({
      id: "waitlist-offers",
      tone: "warning",
      icon: "offer",
      count,
      title: `${count} ${plural(count, "ponuda čeka", "ponude čekaju", "ponuda čeka")} odgovor`,
      detail: `Prva istječe u ${timeLabel(pendingOffers[0]!.expiresAt, timezone)}.`,
      href: `${path("lista-cekanja")}?view=OFFERED`,
      actionLabel: "Pogledaj ponude",
    });
  }

  if (pendingTransfers) {
    items.push({
      id: "transfers",
      tone: "warning",
      icon: "transfer",
      count: pendingTransfers,
      title: `${pendingTransfers} ${plural(pendingTransfers, "transfer čeka", "transfera čekaju", "transfera čeka")} odluku`,
      detail: "Djelatnik ne može raditi na drugoj lokaciji dok se ne odobri.",
      href: path("transferi"),
      actionLabel: "Riješi transfere",
    });
  }

  if (noShowVisits.length) {
    items.push({
      id: "no-show",
      tone: "warning",
      icon: "noShow",
      count: noShowVisits.length,
      title: `${appointmentsLabel(noShowVisits.length)} danas nije došlo`,
      detail: "Oslobođeno vrijeme možete ponuditi nekome s liste čekanja.",
      href: path("lista-cekanja"),
      actionLabel: "Popuni termin",
    });
  }

  if (unreachable.length) {
    items.push({
      id: "unreachable",
      tone: "info",
      icon: "unreachable",
      count: unreachable.length,
      title: `${clientsLabel(unreachable.length)} danas bez e-maila`,
      detail: "Podsjetnik im ne može otići automatski — nazovite ih.",
      href: path("klijenti"),
      actionLabel: "Otvori klijente",
    });
  }

  if (absences.length) {
    const count = absences.length;
    items.push({
      id: "absences",
      tone: "info",
      icon: "absence",
      count,
      title: `${count} ${plural(count, "djelatnik je odsutan", "djelatnika su odsutna", "djelatnika je odsutno")} danas`,
      detail: [...new Set(absences.map((absence) => absence.label))].join(" · "),
      href: path("odsutnosti"),
      actionLabel: "Otvori odsutnosti",
    });
  }

  if (waitlistOpen) {
    items.push({
      id: "waitlist-open",
      tone: "info",
      icon: "waiting",
      count: waitlistOpen,
      title: `${clientsLabel(waitlistOpen)} čeka slobodan termin`,
      detail: "Čim se termin oslobodi, sustav im se javlja sam.",
      href: path("lista-cekanja"),
      actionLabel: "Lista čekanja",
    });
  }

  return items;
}
