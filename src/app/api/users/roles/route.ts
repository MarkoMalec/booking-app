import { prisma } from "~/lib/prisma";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";

export async function GET(_request: NextRequest) {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;

  try {
    const roles = await prisma.role.findMany();

    return Response.json(roles);
  } catch (error) {
    console.error("Error fetching roles:", error);
    return new Response("Failed to fetch roles", { status: 500 });
  }
}
