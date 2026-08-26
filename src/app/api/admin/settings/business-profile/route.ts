import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { prisma } from "~/lib/prisma";
import { businessProfileSchema } from "~/lib/scheduling/contracts";

export async function PUT(request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
  );
  if (!access.ok) return access.response;

  const parsed = businessProfileSchema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Podaci o poslovanju nisu ispravni.",
        issues: parsed.error.flatten(),
      },
      { status: 400 },
    );
  }

  const {
    contactEmail,
    contactPhone,
    address,
    legalName,
    oib,
    vatId,
    registeredAddress,
    billingAddress,
    ...requiredFields
  } = parsed.data;
  const saved = await prisma.businessSettings.update({
    where: { businessId: access.context.business.id },
    data: {
      ...requiredFields,
      contactEmail: contactEmail?.length ? contactEmail : null,
      contactPhone: contactPhone.length ? contactPhone : null,
      address: address.length ? address : null,
      legalName: legalName.length ? legalName : null,
      oib: oib?.length ? oib : null,
      vatId: vatId.length ? vatId : null,
      registeredAddress: registeredAddress.length ? registeredAddress : null,
      billingAddress: billingAddress.length ? billingAddress : null,
    },
    select: {
      businessName: true,
      businessType: true,
      contactEmail: true,
      contactPhone: true,
      address: true,
      currency: true,
      legalName: true,
      oib: true,
      vatId: true,
      registeredAddress: true,
      billingAddress: true,
    },
  });

  return NextResponse.json(saved);
}
