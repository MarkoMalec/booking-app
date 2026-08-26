import bcrypt from "bcryptjs";
import { prisma, handlePrismaError } from "~/lib/prisma";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { PERMISSIONS } from "~/lib/authorization/permissions";
import { requireBusinessPermission } from "~/lib/api/authorization";
import { adminUserCreateSchema } from "~/lib/scheduling/contracts";

export async function POST(req: NextRequest): Promise<NextResponse> {
  const access = await requireBusinessPermission(
    PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
  );
  if (!access.ok) return access.response;

  try {
    const parsed = adminUserCreateSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid user data.", issues: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const { name, email, phone, image, password, roleId } = parsed.data;

    const hashedPassword = await bcrypt.hash(password, 12);

    const existingUser = await prisma.user.findFirst({
      where: {
        phone: phone,
        memberships: { some: { businessId: access.context.business.id } },
      },
    });

    if (existingUser) {
      return NextResponse.json({
        status: 200,
        json: {
          user: existingUser,
          message: "User already exists! Continuing...",
        },
      });
    }

    const newUser = await prisma.user.create({
      data: {
        name: name,
        email: email,
        phone: phone,
        password: hashedPassword,
        roleId,
        image: image,
        memberships: {
          create: {
            businessId: access.context.business.id,
            roleId,
            businessRole: "MEMBER",
            status: "ACTIVE",
            joinedAt: new Date(),
          },
        },
      },
    });

    return NextResponse.json({
      status: 200,
      json: { user: newUser, message: "User created successfully!" },
    });
  } catch (error) {
    handlePrismaError(error);

    return NextResponse.json({
      status: 500,
      json: { message: "Internal server error" },
    });
  }
}
