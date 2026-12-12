import { prisma } from "~/lib/prisma";
import { widgetSiteOrigin } from "./widgetSite";

const DAY_MS = 24 * 60 * 60_000;

/**
 * Stamps "the widget loaded on this site" for the settings overview. At most
 * one write a day per business: the condition lives in the update itself, so
 * a busy booking page costs one cheap no-op query per view.
 */
export async function recordWidgetSeen(input: {
  businessSlug: string;
  parentOrigin: string | undefined;
  referer: string | null;
  appHost: string | null;
}) {
  const origin = widgetSiteOrigin(
    input.parentOrigin,
    input.referer,
    input.appHost,
  );
  if (!origin) return;
  const now = new Date();
  await prisma.businessSettings.updateMany({
    where: {
      business: { slug: input.businessSlug },
      OR: [
        { widgetSeenAt: null },
        { widgetSeenAt: { lt: new Date(now.getTime() - DAY_MS) } },
        { widgetSeenOrigin: { not: origin } },
      ],
    },
    data: { widgetSeenAt: now, widgetSeenOrigin: origin },
  });
}
