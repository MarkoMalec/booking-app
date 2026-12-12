"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { PersonAvatar } from "~/components/admin/page/PersonAvatar";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import { plural } from "~/lib/dashboard/labels";

type MemberPermission = {
  key: string;
  label: string;
  description: string;
  defaultEnabled: boolean;
  effectiveEnabled: boolean;
  overrideEffect: "ALLOW" | "DENY" | null;
};

export type PermissionMember = {
  id: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  businessRole: "OWNER" | "MEMBER";
  locationRole: "MANAGER" | "VIEWER" | null;
  isWorker: boolean;
  category:
    | "OWNER"
    | "LOCATION_MANAGER"
    | "OTHER_MANAGER"
    | "LOCATION_WORKER"
    | "OTHER_WORKER";
  workerLocations: string[];
  canEditPermissions: boolean;
  permissions: MemberPermission[];
};

type Role = "OWNER" | "MANAGER" | "MEMBER";

/** Owners first, then this location's people, then everyone else. */
const CATEGORY_ORDER: PermissionMember["category"][] = [
  "OWNER",
  "LOCATION_MANAGER",
  "LOCATION_WORKER",
  "OTHER_MANAGER",
  "OTHER_WORKER",
];

/** Permissions grouped by the first part of their key ("clients.view"). */
const PERMISSION_GROUPS: Array<{ label: string; prefixes: string[] }> = [
  { label: "Termini", prefixes: ["appointments"] },
  { label: "Klijenti i lista čekanja", prefixes: ["clients", "waitlist"] },
  { label: "Tim", prefixes: ["workers", "schedules", "transfers"] },
  {
    label: "Lokacija i ponuda",
    prefixes: ["location", "locations", "booking", "services"],
  },
  { label: "Poslovanje i pristup", prefixes: ["business", "permissions"] },
];

export function PermissionManager({
  location,
  members,
  canManageRoles,
  currentMembershipId,
}: {
  location: { id: string; name: string };
  members: PermissionMember[];
  canManageRoles: boolean;
  currentMembershipId: string;
}) {
  const sorted = [...members].sort(
    (a, b) =>
      CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category),
  );

  return members.length === 0 ? (
    <Card className="border-dashed px-5 py-10 text-center text-sm text-muted-foreground">
      Nema članova kojima možete uređivati ovlasti na ovoj lokaciji.
    </Card>
  ) : (
    <Card className="overflow-hidden">
      <ul className="divide-y">
        {sorted.map((member) => (
          <MemberRow
            key={member.id}
            member={member}
            location={location}
            canManageRoles={canManageRoles}
            isCurrentUser={member.id === currentMembershipId}
          />
        ))}
      </ul>
    </Card>
  );
}

function MemberRow({
  member,
  location,
  canManageRoles,
  isCurrentUser,
}: {
  member: PermissionMember;
  location: { id: string; name: string };
  canManageRoles: boolean;
  isCurrentUser: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<Role | null>(null);
  const role: Role =
    member.businessRole === "OWNER"
      ? "OWNER"
      : member.locationRole === "MANAGER"
        ? "MANAGER"
        : "MEMBER";
  const roleLabels: Record<Role, string> = {
    OWNER: "Vlasnik",
    MANAGER: `Voditelj · ${location.name}`,
    MEMBER:
      member.category === "OTHER_MANAGER"
        ? "Voditelj druge lokacije"
        : member.isWorker
          ? "Djelatnik"
          : "Član poslovanja",
  };
  const exceptions = member.permissions.filter(
    (permission) => permission.overrideEffect !== null,
  ).length;
  const firstName = member.name.split(" ")[0] ?? member.name;

  const send = async (url: string, method: string, body: object) => {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = (await response.json()) as { error?: string };
    if (!response.ok) throw new Error(result.error ?? "Promjena nije uspjela.");
  };

  const changeRole = async (next: Role) => {
    setSaving("role");
    try {
      if ((role === "OWNER") !== (next === "OWNER")) {
        await send(`/api/admin/business-memberships/${member.id}`, "PATCH", {
          businessRole: next === "OWNER" ? "OWNER" : "MEMBER",
        });
      }
      if (next !== "OWNER" && (role === "MANAGER") !== (next === "MANAGER")) {
        await send("/api/admin/location-memberships", "PUT", {
          membershipId: member.id,
          locationId: location.id,
          role: next === "MANAGER" ? "MANAGER" : null,
        });
      }
      toast.success(`${member.name}: ${roleLabels[next]}.`);
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(null);
    }
  };

  const setPermission = async (
    permission: MemberPermission,
    effect: "ALLOW" | "DENY" | null,
  ) => {
    setSaving(permission.key);
    try {
      await send("/api/admin/permissions", "PUT", {
        granteeMembershipId: member.id,
        locationId: location.id,
        permission: permission.key,
        effect,
      });
      toast.success("Ovlast je spremljena.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(null);
    }
  };

  const consequence: Record<Role, string> = {
    OWNER: `${firstName} će moći mijenjati pravne podatke, naplatu, sve lokacije i ovlasti svih članova, uključujući vaše. Ovo kasnije može poništiti samo vlasnik.`,
    MANAGER: `${firstName} će voditi lokaciju ${location.name}: termine, tim, smjene i postavke te lokacije.`,
    MEMBER:
      role === "OWNER"
        ? `${firstName} gubi pristup pravnim podacima, naplati i ovlastima članova.`
        : `${firstName} više neće voditi lokaciju ${location.name}.`,
  };
  const groups = PERMISSION_GROUPS.map((group) => ({
    label: group.label,
    permissions: member.permissions.filter((permission) =>
      group.prefixes.includes(permission.key.split(".")[0] ?? ""),
    ),
  })).filter((group) => group.permissions.length > 0);

  return (
    <Collapsible asChild>
      <li>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
          <PersonAvatar name={member.name} image={member.image} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">
              {member.name}
              {isCurrentUser && (
                <span className="font-normal text-muted-foreground"> (vi)</span>
              )}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {member.email}
            </p>
          </div>
          {canManageRoles && !isCurrentUser ? (
            <Select
              value={role}
              disabled={saving !== null}
              onValueChange={(next: Role) =>
                next !== role && setPendingRole(next)
              }
            >
              <SelectTrigger
                className="w-56 bg-card"
                aria-label={`Uloga: ${member.name}`}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(roleLabels) as Role[]).map((option) => (
                  <SelectItem key={option} value={option}>
                    {roleLabels[option]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : (
            <span className="w-56 text-sm">{roleLabels[role]}</span>
          )}
          <span className="w-24 text-right">
            {role === "OWNER" ? (
              <span className="text-xs text-muted-foreground">sve ovlasti</span>
            ) : exceptions > 0 ? (
              <Badge variant="warn">
                {exceptions}{" "}
                {plural(exceptions, "iznimka", "iznimke", "iznimaka")}
              </Badge>
            ) : (
              <span className="text-xs text-muted-foreground">prema ulozi</span>
            )}
          </span>
          {role !== "OWNER" && (
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="group size-8"
                aria-label={`Ovlasti: ${member.name}`}
              >
                <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
              </Button>
            </CollapsibleTrigger>
          )}
        </div>
        {role !== "OWNER" && (
          <CollapsibleContent className="space-y-4 bg-muted/30 px-5 pb-5 pt-2 sm:pl-[4.25rem]">
            <p className="text-xs text-muted-foreground">
              Iznimke vrijede samo za lokaciju {location.name}.
              {member.workerLocations.length > 0 &&
                ` Radi na: ${member.workerLocations.join(", ")}.`}
            </p>
            {member.canEditPermissions ? (
              groups.map((group) => (
                <div key={group.label}>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {group.label}
                  </p>
                  <ul className="mt-1 divide-y">
                    {group.permissions.map((permission) => (
                      <li
                        key={permission.key}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <span
                          className="text-sm"
                          title={permission.description}
                        >
                          {permission.label}
                        </span>
                        <ToggleGroup
                          type="single"
                          variant="segmented"
                          size="sm"
                          disabled={saving !== null}
                          value={permission.overrideEffect ?? "ROLE"}
                          onValueChange={(next) =>
                            next &&
                            void setPermission(
                              permission,
                              next === "ROLE"
                                ? null
                                : (next as "ALLOW" | "DENY"),
                            )
                          }
                          aria-label={permission.label}
                        >
                          <ToggleGroupItem value="ROLE">
                            Prema ulozi {permission.defaultEnabled ? "✓" : "✗"}
                          </ToggleGroupItem>
                          <ToggleGroupItem value="ALLOW">
                            Dopušteno
                          </ToggleGroupItem>
                          <ToggleGroupItem value="DENY">
                            Zabranjeno
                          </ToggleGroupItem>
                        </ToggleGroup>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">
                Nemate pravo mijenjati ovlasti ovog člana.
              </p>
            )}
          </CollapsibleContent>
        )}
        <ConfirmDialog
          open={pendingRole !== null}
          onOpenChange={(open) => !open && setPendingRole(null)}
          title={
            pendingRole === "OWNER"
              ? `Postaviti ${member.name} za vlasnika?`
              : `Promijeniti ulogu: ${member.name}?`
          }
          description={pendingRole ? consequence[pendingRole] : ""}
          confirmLabel={
            pendingRole === "OWNER"
              ? "Da, postavi za vlasnika"
              : `Da, postavi: ${pendingRole ? roleLabels[pendingRole] : ""}`
          }
          destructive={role === "OWNER"}
          onConfirm={() => (pendingRole ? changeRole(pendingRole) : undefined)}
        />
      </li>
    </Collapsible>
  );
}
