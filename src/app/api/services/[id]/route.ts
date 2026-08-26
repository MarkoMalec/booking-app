import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { prisma } from "~/lib/prisma";
import { resolvePublicBusiness } from "~/lib/business/context";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const { id } = await params;
  const business = await resolvePublicBusiness(
    req.nextUrl.searchParams.get("businessSlug") ?? undefined,
  );
  if (!business) {
    return NextResponse.json({ error: "Business not found." }, { status: 404 });
  }

  const task = await prisma.service.findFirst({
    where: {
      id: Number(id),
      businessId: business.id,
    },
  });

  return NextResponse.json(task);
}
