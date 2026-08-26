import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "~/lib/prisma";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { adminUserEditSchema } from "~/lib/scheduling/contracts";

export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;

  try {
    const parsed = adminUserEditSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid user data.", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const { id, name, email, password, fileUrl, image, roleId, bio } =
      parsed.data;

    const currentUser = await prisma.user.findFirst({
      where: {
        id,
        memberships: { some: { businessId: access.context.business.id } },
      },
    });
    if (!currentUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    const nextImage = fileUrl ?? image;
    const hashedPassword = password
      ? await bcrypt.hash(password, 12)
      : undefined;
    const dataToUpdate = {
      ...(name !== undefined ? { name } : {}),
      ...(email !== undefined ? { email } : {}),
      ...(nextImage !== undefined ? { image: nextImage || null } : {}),
      ...(hashedPassword ? { password: hashedPassword } : {}),
      ...(roleId !== undefined ? { roleId } : {}),
      ...(bio !== undefined ? { bio: bio || null } : {}),
    };

    const user = await prisma.$transaction(async (transaction) => {
      if (roleId) {
        await transaction.businessMembership.update({
          where: {
            businessId_userId: {
              businessId: access.context.business.id,
              userId: id,
            },
          },
          data: { roleId },
        });
      }
      return transaction.user.update({
        where: { id },
        data: dataToUpdate,
      });
    });

    return NextResponse.json({
      status: 200,
      json: { user, message: "User updated successfully." },
    });
  } catch (error) {
    console.error("Error in PATCH /api/user/edit:", error);
    return NextResponse.json({
      status: 500,
      json: { message: "Server error" },
      error,
    });
  }
}
