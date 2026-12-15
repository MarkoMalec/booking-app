import { extendLocale, hr } from "@sloth-scheduler/react/locales";

/** Croatian scheduler texts, worded for appointments and staff where the defaults are generic. */
export const schedulerLocale = extendLocale(hr, {
  scheduler: {
    fullscreen: "Prikaži preko cijelog zaslona",
    exitFullscreen: "Izađi iz prikaza preko cijelog zaslona",
  },
  eventEditor: {
    title: "Uredi termin",
    name: "Ime",
    resource: "Djelatnik i usluga",
    delete: "Otkaži termin",
    deleteConfirm: "Želite li otkazati ovaj termin?",
    confirmDelete: "Nastavi…",
    keepEvent: "Zadrži termin",
  },
  resourceGrouping: {
    chooseResourcesTitle: "Odaberite podatke termina",
    chooseResourcesDescription: "Odaberite uslugu potrebnu za stvaranje termina.",
    createEvent: "Stvori termin",
  },
  shiftScheduler: {
    worker: "Djelatnik",
    moveTo: "Djelatnik",
    choosePerson: "Odaberite djelatnika…",
    noWorkers: "Na ovoj lokaciji još nema djelatnika.",
    onAbsence: "Djelatnik je taj dan odsutan.",
    onClosedDay: "Lokacija je taj dan zatvorena.",
    onePerDay: "Djelatnik taj dan već ima smjenu.",
    monthHint:
      "Kliknite dan da dodate djelatnika, ili kliknite datum za detaljno planiranje. Povucite smjenu na drugi dan da je premjestite, uz Alt (⌥) da je kopirate.",
  },
});
