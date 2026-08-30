import type { BookingEmailData } from "./types.ts";

function inDays(days: number, utcHour: number, minutes = 0) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(utcHour, minutes, 0, 0);
  return date.toISOString();
}

/** Realistic sample booking used by the admin live preview and by test sends. */
export function bookingEmailPreviewData(
  overrides: Partial<BookingEmailData> = {},
): BookingEmailData {
  const start = inDays(3, 8);
  const middle = inDays(3, 8, 45);
  const end = inDays(3, 9, 30);

  return {
    business: {
      name: "Emm Beauty",
      timezone: "Europe/Zagreb",
      currency: "EUR",
      contactPhone: "+385 91 234 5678",
      contactEmail: "info@emmbeauty.hr",
      websiteUrl: "https://emmbeauty.hr",
      ...overrides.business,
    },
    location: {
      name: "Zagreb Centar",
      address: "Ilica 1, 10000 Zagreb",
      contactPhone: "+385 91 234 5678",
      ...overrides.location,
    },
    booking: {
      reference: "EB-2481",
      customerName: "Ana Horvat",
      startTime: start,
      endTime: end,
      totalPrice: 68,
      note: "Molim termin uz prozor ako je moguće.",
      segments: [
        {
          serviceName: "Manikura s trajnim lakom",
          workerName: "Marta Kovač",
          startTime: start,
          endTime: middle,
          price: 38,
        },
        {
          serviceName: "Njega ruku",
          workerName: "Marta Kovač",
          startTime: middle,
          endTime: end,
          price: 30,
        },
      ],
      ...overrides.booking,
    },
    previous: overrides.previous ?? {
      startTime: inDays(2, 13),
      endTime: inDays(2, 14, 30),
    },
    cancellationReason:
      overrides.cancellationReason ?? "Djelatnica je nenadano spriječena.",
    manageUrl: overrides.manageUrl ?? "https://example.com/rezervacija/EB-2481",
    rebookUrl: overrides.rebookUrl ?? "https://example.com/termini",
    // Present on every preview so the three WAITLIST_* templates render with
    // realistic content in the editor and in `npm run emails:preview`.
    waitlist:
      overrides.waitlist === undefined
        ? {
            window: {
              earliestDate: inDays(1, 12),
              latestDate: inDays(8, 12),
              daysOfWeek: [3, 5],
              earliestTime: null,
              latestTime: "12:00",
            },
            serviceNames: ["Manikura s trajnim lakom", "Njega ruku"],
            workerName: "Marta Kovač",
            respondBy: inDays(0, 12, 30),
            exclusive: true,
            closedReason: "Traženo razdoblje je isteklo.",
            actionUrl: "https://example.com/lista-cekanja/ponuda?token=demo",
            declineUrl:
              "https://example.com/lista-cekanja/ponuda?token=demo&odgovor=ne",
          }
        : overrides.waitlist,
    locale: overrides.locale,
  };
}
