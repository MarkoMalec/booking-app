import { BookingAppearanceForm } from "~/components/admin/BookingAppearanceForm";
import { hasPermission } from "~/lib/authorization/check";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { bookingAppearanceFromSettings } from "~/lib/public-booking/appearance";
import { prisma } from "~/lib/prisma";

export default async function BookingAppearancePage() {
  const context = await getDashboardPageContext();
  if (
    !hasPermission(context.actor, PERMISSIONS.BUSINESS_SETTINGS_MANAGE, {
      businessId: context.business.id,
    })
  ) {
    return (
      <div className="mx-auto w-full max-w-4xl rounded-2xl border border-dashed p-10 text-center">
        <h1 className="text-2xl font-semibold">
          Izgled rezervacija uređuje vlasnik
        </h1>
        <p className="mt-2 text-muted-foreground">
          Ovo je postavka cijelog poslovanja i primjenjuje se na sve javne
          lokacije.
        </p>
      </div>
    );
  }

  const settings = await prisma.businessSettings.findUniqueOrThrow({
    where: { businessId: context.business.id },
    select: {
      businessName: true,
      bookingPrimaryColor: true,
      bookingBackgroundColor: true,
      bookingSurfaceColor: true,
      bookingBorderColor: true,
      bookingSummaryColor: true,
      bookingTextColor: true,
      bookingCornerRadius: true,
      bookingFontFamily: true,
      bookingDensity: true,
      bookingShowLocationContact: true,
      bookingShowWorkerImages: true,
      bookingCardShadow: true,
    },
  });

  return (
    <BookingAppearanceForm
      businessName={settings.businessName}
      initialValue={bookingAppearanceFromSettings(settings)}
    />
  );
}

export const dynamic = "force-dynamic";
