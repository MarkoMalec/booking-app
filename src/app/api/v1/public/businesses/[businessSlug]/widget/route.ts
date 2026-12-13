import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  bookingAppearanceFromSettings,
  bookingAppearanceSelect,
} from "~/lib/public-booking/appearance";
import { widgetConfigFromSettings } from "~/lib/public-booking/widgetConfig";
import { prisma } from "~/lib/prisma";

type RouteContext = { params: Promise<{ businessSlug: string }> };

/**
 * What `booking-widget.js` needs to draw itself on the owner's website. Read
 * by any site the snippet is pasted on, so it is open to every origin and holds
 * only what visitors see anyway.
 */
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  // Short: a saved change should reach the website within a minute.
  "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
};

export async function GET(_request: NextRequest, context: RouteContext) {
  const { businessSlug } = await context.params;
  const settings = await prisma.businessSettings.findFirst({
    where: { business: { slug: businessSlug } },
    select: { businessName: true, widgetConfig: true, ...bookingAppearanceSelect },
  });
  if (!settings) {
    return NextResponse.json(
      { error: "Booking business not found." },
      { status: 404, headers: HEADERS },
    );
  }
  const config = widgetConfigFromSettings(settings.widgetConfig);
  return NextResponse.json(
    {
      ...config,
      color:
        config.buttonColor ??
        bookingAppearanceFromSettings(settings).primaryColor,
      title: `Online rezervacija — ${settings.businessName}`,
    },
    { headers: HEADERS },
  );
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}
