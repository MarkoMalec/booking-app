import assert from "node:assert/strict";
import test from "node:test";
import { getPublicBookingCatalog } from "../../src/lib/public-booking/catalog.js";

void test("public catalog is tenant and location scoped and excludes staff credentials", async () => {
  let requestedSlug: string | undefined;
  let requestedLocation: string | undefined;
  const database = {
    business: {
      findUnique: async (args: { where: { slug: string } }) => {
        requestedSlug = args.where.slug;
        return {
          id: "business-a",
          slug: "emm-beauty",
          subscription: { status: "ACTIVE", planKey: "standard" },
          settings: {
            businessName: "Emm Beauty",
            currency: "EUR",
            brandColors: null,
            brandFontFamily: "POPPINS",
            brandLogoUrl: null,
            bookingPrimaryColor: "#E5B585",
            bookingBackgroundColor: "#F7F5F2",
            bookingSurfaceColor: "#FFFFFF",
            bookingBorderColor: "#E4E4E7",
            bookingSummaryColor: "#F4F4FF",
            bookingTextColor: "#18181B",
            bookingCornerRadius: 16,
            bookingFontFamily: "POPPINS",
            bookingDensity: "COMFORTABLE",
            bookingShowLocationContact: true,
            bookingShowWorkerImages: true,
            bookingCardShadow: true,
          },
        };
      },
    },
    location: {
      findMany: async (args: { where: { businessId: string } }) => {
        assert.equal(args.where.businessId, "business-a");
        return [
          {
            id: "location-a",
            slug: "centar",
            name: "Centar",
            addressLine1: "Ilica 1",
            addressLine2: null,
            postalCode: "10000",
            city: "Zagreb",
            contactPhone: "+385 91 000 0000",
          },
        ];
      },
      findFirst: async (args: {
        where: { businessId: string; slug?: string };
      }) => {
        assert.equal(args.where.businessId, "business-a");
        requestedLocation = args.where.slug;
        return {
          id: "location-a",
          slug: "centar",
          name: "Centar",
          addressLine1: "Ilica 1",
          addressLine2: null,
          postalCode: "10000",
          city: "Zagreb",
          contactPhone: "+385 91 000 0000",
          timezone: "Europe/Zagreb",
          settings: {
            bookingHorizonDays: 14,
            minimumLeadMinutes: 60,
            slotIntervalMinutes: 15,
          },
        };
      },
    },
    serviceCategory: {
      findMany: async (args: { where: { businessId: string } }) => {
        assert.equal(args.where.businessId, "business-a");
        return [
          {
            id: "category-1",
            name: "Nokti",
            services: [
              {
                id: 4,
                name: "Manikura",
                description: null,
                duration: 60,
                price: 35,
                locations: [{ priceOverride: null, durationOverride: null }],
                workers: [
                  {
                    customDuration: null,
                    worker: {
                      id: 7,
                      color: "#123456",
                      user: {
                        name: "Mia",
                        image: null,
                        bio: null,
                        email: "private@example.com",
                        password: "private-hash",
                      },
                    },
                  },
                ],
              },
            ],
          },
        ];
      },
    },
  };

  const catalog = await getPublicBookingCatalog(
    "emm-beauty",
    "centar",
    database as never,
  );
  assert.equal(requestedSlug, "emm-beauty");
  assert.equal(requestedLocation, "centar");
  const serialized = JSON.stringify(catalog);
  assert.equal(serialized.includes("private@example.com"), false);
  assert.equal(serialized.includes("private-hash"), false);
  assert.equal(catalog?.business.location.slug, "centar");
  assert.deepEqual(catalog?.business.locations, [
    {
      slug: "centar",
      name: "Centar",
      address: "Ilica 1",
      city: "10000 Zagreb",
      contactPhone: "+385 91 000 0000",
    },
  ]);
  assert.equal(catalog?.business.appearance.primaryColor, "#E5B585");
  assert.equal(catalog?.business.demoMode, false);
  assert.equal(catalog?.categories[0]?.services[0]?.workers[0]?.name, "Mia");
});
