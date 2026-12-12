import { LocationRequired } from "~/components/admin/page/LocationRequired";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { PermissionManager } from "~/components/admin/permissions/PermissionManager";
import type { AuthorizationActor } from "~/lib/authorization/actor";
import { hasPermission } from "~/lib/authorization/check";
import {
  MANAGER_DELEGABLE_PERMISSIONS,
  PERMISSION_CATALOG,
  PERMISSIONS,
} from "~/lib/authorization/permissions";
import { getDashboardPageContext } from "~/lib/location/context";
import { prisma } from "~/lib/prisma";

export default async function PermissionsPage() {
  const context = await getDashboardPageContext();
  const location = context.activeLocation;
  if (!location) {
    return (
      <LocationRequired
        destination="permissions"
        reason="Uloga voditelja i iznimke u ovlastima uvijek se dodjeljuju za jednu lokaciju."
        businessSlug={context.business.slug}
        path="postavke/ovlasti"
        locations={context.locations}
      />
    );
  }
  const actorIsOwner = context.actor.businessRole === "OWNER";
  const actorCanManage = hasPermission(
    context.actor,
    PERMISSIONS.PERMISSIONS_MANAGE,
    { businessId: context.business.id, locationId: location.id },
  );
  if (!actorCanManage) {
    return (
      <PageHeader
        destination="permissions"
        description="Ovu stranicu mogu koristiti vlasnici i voditelji lokacije."
      />
    );
  }

  const memberships = await prisma.businessMembership.findMany({
    where: {
      businessId: context.business.id,
      status: "ACTIVE",
      ...(actorIsOwner
        ? {
            OR: [
              {
                businessRole: "OWNER",
                role: { name: { in: ["ADMIN", "WORKER"] } },
              },
              {
                locationMemberships: {
                  some: { role: "MANAGER", status: "ACTIVE" },
                },
                role: { name: { in: ["ADMIN", "WORKER"] } },
              },
              {
                user: {
                  workerProfile: {
                    businessId: context.business.id,
                    status: "ACTIVE",
                  },
                },
              },
            ],
          }
        : {
            businessRole: "MEMBER",
            user: {
              workerProfile: {
                businessId: context.business.id,
                status: "ACTIVE",
                locationAssignments: {
                  some: {
                    locationId: location.id,
                    startsAt: { lte: new Date() },
                    OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
                  },
                },
              },
            },
            locationMemberships: {
              none: { role: "MANAGER", status: "ACTIVE" },
            },
          }),
    },
    orderBy: [{ businessRole: "asc" }, { user: { name: "asc" } }],
    select: {
      id: true,
      userId: true,
      businessRole: true,
      status: true,
      user: {
        select: {
          name: true,
          email: true,
          image: true,
          workerProfile: {
            select: {
              id: true,
              status: true,
              locationAssignments: {
                where: {
                  startsAt: { lte: new Date() },
                  OR: [{ endsAt: null }, { endsAt: { gt: new Date() } }],
                },
                select: {
                  locationId: true,
                  location: { select: { name: true } },
                },
              },
            },
          },
        },
      },
      locationMemberships: {
        where: { status: "ACTIVE" },
        select: {
          locationId: true,
          role: true,
          status: true,
          location: { select: { name: true } },
        },
      },
      permissionOverrides: {
        select: {
          locationId: true,
          permission: true,
          scope: true,
          effect: true,
        },
      },
    },
  });
  const definitions = PERMISSION_CATALOG.filter(
    (definition) =>
      definition.scope === "LOCATION" &&
      !definition.ownerOnly &&
      (actorIsOwner || MANAGER_DELEGABLE_PERMISSIONS.has(definition.key)),
  );
  const items = memberships.map((membership) => {
    const targetActor: AuthorizationActor = {
      userId: membership.userId,
      businessId: context.business.id,
      membershipId: membership.id,
      businessRole: membership.businessRole,
      membershipStatus: membership.status,
      locationMemberships: membership.locationMemberships,
      permissionOverrides: membership.permissionOverrides,
      workerId:
        membership.user.workerProfile?.status === "ACTIVE"
          ? membership.user.workerProfile.id
          : null,
      workerLocationIds:
        membership.user.workerProfile?.locationAssignments.map(
          (assignment) => assignment.locationId,
        ) ?? [],
    };
    const actorWithoutOverrides = { ...targetActor, permissionOverrides: [] };
    const targetIsManager = membership.locationMemberships.some(
      (entry) => entry.role === "MANAGER",
    );
    const managesCurrentLocation = membership.locationMemberships.some(
      (entry) => entry.locationId === location.id && entry.role === "MANAGER",
    );
    const worksAtCurrentLocation =
      membership.user.workerProfile?.locationAssignments.some(
        (assignment) => assignment.locationId === location.id,
      ) ?? false;
    const canEditPermissions =
      membership.businessRole !== "OWNER" &&
      (actorIsOwner ||
        (!targetIsManager && membership.id !== context.actor.membershipId));
    return {
      id: membership.id,
      userId: membership.userId,
      name: membership.user.name ?? "Neimenovani korisnik",
      email: membership.user.email ?? "E-mail nije unesen",
      image: membership.user.image,
      businessRole: membership.businessRole,
      locationRole:
        membership.locationMemberships.find(
          (entry) => entry.locationId === location.id,
        )?.role ?? null,
      isWorker: membership.user.workerProfile?.status === "ACTIVE",
      category:
        membership.businessRole === "OWNER"
          ? ("OWNER" as const)
          : managesCurrentLocation
            ? ("LOCATION_MANAGER" as const)
            : targetIsManager
              ? ("OTHER_MANAGER" as const)
              : worksAtCurrentLocation
                ? ("LOCATION_WORKER" as const)
                : ("OTHER_WORKER" as const),
      workerLocations: [
        ...new Set([
          ...(membership.user.workerProfile?.locationAssignments.map(
            (assignment) => assignment.location.name,
          ) ?? []),
          ...membership.locationMemberships
            .filter((entry) => entry.role === "MANAGER")
            .map((entry) => entry.location.name),
        ]),
      ],
      canEditPermissions,
      permissions: definitions.map((definition) => ({
        key: definition.key,
        label: definition.label,
        description: definition.description,
        defaultEnabled: hasPermission(actorWithoutOverrides, definition.key, {
          businessId: context.business.id,
          locationId: location.id,
          workerId: targetActor.workerId,
        }),
        effectiveEnabled: hasPermission(targetActor, definition.key, {
          businessId: context.business.id,
          locationId: location.id,
          workerId: targetActor.workerId,
        }),
        overrideEffect:
          membership.permissionOverrides.find(
            (override) =>
              override.locationId === location.id &&
              override.permission === definition.key,
          )?.effect ?? null,
      })),
    };
  });

  return (
    <>
      <PageHeader
        destination="permissions"
        description="Uloga određuje što netko smije. Pojedinačne iznimke postavite unutar člana."
      />
      <PermissionManager
        location={location}
        members={items}
        canManageRoles={actorIsOwner}
        currentMembershipId={context.actor.membershipId}
      />
    </>
  );
}
