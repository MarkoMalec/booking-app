import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { locationSchema } from "~/lib/organization/contracts";
import { prisma } from "~/lib/prisma";

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

export async function POST(request: NextRequest) {
  const access = await requireBusinessPermission(PERMISSIONS.LOCATIONS_CREATE);
  if (!access.ok) return access.response;
  const parsed = locationSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Podaci lokacije nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const baseSlug = slugify(parsed.data.name) || "lokacija";
  const existing = await prisma.location.findMany({
    where: {
      businessId: access.context.business.id,
      slug: { startsWith: baseSlug },
    },
    select: { slug: true },
  });
  const slugs = new Set(existing.map((entry) => entry.slug));
  let slug = baseSlug;
  let suffix = 2;
  while (slugs.has(slug)) slug = `${baseSlug}-${suffix++}`;

  const location = await prisma.$transaction(async (transaction) => {
    const created = await transaction.location.create({
      data: {
        businessId: access.context.business.id,
        slug,
        ...parsed.data,
        addressLine1: parsed.data.addressLine1.length
          ? parsed.data.addressLine1
          : null,
        addressLine2: parsed.data.addressLine2.length
          ? parsed.data.addressLine2
          : null,
        postalCode: parsed.data.postalCode.length
          ? parsed.data.postalCode
          : null,
        city: parsed.data.city.length ? parsed.data.city : null,
        contactEmail: parsed.data.contactEmail?.length
          ? parsed.data.contactEmail
          : null,
        contactPhone: parsed.data.contactPhone.length
          ? parsed.data.contactPhone
          : null,
        openingHours: {
          create: Array.from({ length: 7 }, (_, dayOfWeek) => ({
            dayOfWeek,
            opensAt: "09:00",
            closesAt: "17:00",
            isClosed: dayOfWeek === 0,
          })),
        },
      },
    });
    await transaction.locationSettings.create({
      data: {
        businessId: access.context.business.id,
        locationId: created.id,
      },
    });
    const services = await transaction.service.findMany({
      where: { businessId: access.context.business.id },
      select: { id: true },
    });
    if (services.length) {
      await transaction.locationService.createMany({
        data: services.map((service) => ({
          businessId: access.context.business.id,
          locationId: created.id,
          serviceId: service.id,
        })),
      });
    }
    return created;
  });

  return NextResponse.json(location, { status: 201 });
}
