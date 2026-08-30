"use client";

import { useState } from "react";
import {
  ChevronDown,
  Crown,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  UserRoundCog,
} from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Button } from "~/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "~/components/ui/collapsible";
import { Switch } from "~/components/ui/switch";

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

const MEMBER_GROUPS: Array<{
  key: PermissionMember["category"];
  label: string;
  description: string;
}> = [
  {
    key: "OWNER",
    label: "Vlasnici poslovanja",
    description: "Puni pristup poslovanju i svim lokacijama.",
  },
  {
    key: "LOCATION_MANAGER",
    label: "Voditelji ove lokacije",
    description: "Upravljaju svakodnevnim radom odabrane lokacije.",
  },
  {
    key: "LOCATION_WORKER",
    label: "Djelatnici ove lokacije",
    description: "Djelatnici koji redovno rade na odabranoj lokaciji.",
  },
  {
    key: "OTHER_MANAGER",
    label: "Voditelji drugih lokacija",
    description: "Mogu dobiti posebnu ovlast za odabranu lokaciju.",
  },
  {
    key: "OTHER_WORKER",
    label: "Djelatnici drugih lokacija",
    description: "Prikazani su radi mogućih međulokacijskih ovlasti.",
  },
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
  return (
    <div className="min-w-0 space-y-6">
      <div>
        <p className="text-sm font-medium text-primary">
          Pristup i odgovornost
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">
          Uloge i posebne ovlasti
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Uloge daju sigurne zadane ovlasti. Iznimke ispod vrijede samo za
          lokaciju{" "}
          <span className="font-medium text-foreground">{location.name}</span>.
        </p>
      </div>
      <div className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground">
        <ShieldCheck className="mr-2 inline size-4 text-primary" />
        Isključivanje zadane ovlasti stvara izričitu zabranu; uključivanje
        dodatne ovlasti stvara izričito dopuštenje. Vlasničke pravne i poslovne
        postavke nikada se ne mogu delegirati ovdje. Klijenti nisu korisnici
        poslovnog sučelja i zato se ne prikazuju na ovoj stranici.
      </div>
      {members.length === 0 ? (
        <div className="rounded-2xl border border-dashed p-10 text-center text-muted-foreground">
          Nema djelatnika kojima možete uređivati ovlasti na ovoj lokaciji.
        </div>
      ) : (
        <div className="space-y-9">
          {MEMBER_GROUPS.map((group) => {
            const groupMembers = members.filter(
              (member) => member.category === group.key,
            );
            if (!groupMembers.length) return null;
            return (
              <section key={group.key} className="space-y-3">
                <div className="flex items-end justify-between gap-3 border-b pb-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold">{group.label}</h2>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {group.description}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                    {groupMembers.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {groupMembers.map((member) => (
                    <MemberPermissionCard
                      key={member.id}
                      member={member}
                      locationId={location.id}
                      canManageRoles={canManageRoles}
                      isCurrentUser={member.id === currentMembershipId}
                    />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MemberPermissionCard({
  member,
  locationId,
  canManageRoles,
  isCurrentUser,
}: {
  member: PermissionMember;
  locationId: string;
  canManageRoles: boolean;
  isCurrentUser: boolean;
}) {
  const [saving, setSaving] = useState<string | null>(null);
  const router = useRouter();
  const initials = member.name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const roleLabel =
    member.businessRole === "OWNER"
      ? "Vlasnik poslovanja"
      : member.locationRole === "MANAGER"
        ? "Voditelj lokacije"
        : member.category === "OTHER_MANAGER"
          ? "Voditelj druge lokacije"
          : member.isWorker
            ? "Djelatnik"
            : "Član poslovanja";
  const customPermissionCount = member.permissions.filter(
    (permission) => permission.overrideEffect !== null,
  ).length;

  const updatePermission = async (
    permission: MemberPermission,
    checked: boolean,
  ) => {
    setSaving(permission.key);
    const effect =
      checked === permission.defaultEnabled ? null : checked ? "ALLOW" : "DENY";
    try {
      const response = await fetch("/api/admin/permissions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          granteeMembershipId: member.id,
          locationId,
          permission: permission.key,
          effect,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Promjena ovlasti nije uspjela.");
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

  const setLocationManager = async (enabled: boolean) => {
    setSaving("role");
    try {
      const response = await fetch("/api/admin/location-memberships", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          membershipId: member.id,
          locationId,
          role: enabled ? "MANAGER" : null,
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Promjena uloge nije uspjela.");
      toast.success(
        enabled
          ? "Dodijeljena je uloga voditelja."
          : "Uloga voditelja je uklonjena.",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(null);
    }
  };

  const setOwner = async (enabled: boolean) => {
    setSaving("owner");
    try {
      const response = await fetch(
        `/api/admin/business-memberships/${member.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessRole: enabled ? "OWNER" : "MEMBER" }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Promjena vlasništva nije uspjela.");
      toast.success(
        enabled
          ? "Korisnik je sada vlasnik poslovanja."
          : "Vlasnička uloga je uklonjena.",
      );
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(null);
    }
  };

  return (
    <Card className="overflow-hidden shadow-sm">
      <Collapsible defaultOpen={false}>
        <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="size-11 shrink-0">
              <AvatarImage src={member.image ?? undefined} />
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <CardTitle className="truncate text-base">
                {member.name}
              </CardTitle>
              <p className="truncate text-sm text-muted-foreground">
                {member.email}
              </p>
              <p className="mt-1 flex items-center gap-1 text-xs font-medium text-primary">
                {member.businessRole === "OWNER" ? (
                  <Crown className="size-3.5" />
                ) : (
                  <UserRoundCog className="size-3.5" />
                )}
                {roleLabel}
              </p>
            </div>
          </div>
          <div className="flex flex-col gap-3 sm:shrink-0 sm:items-end">
            {canManageRoles && !isCurrentUser && (
              <div className="flex flex-col gap-2 sm:items-end">
                <RoleToggle
                  label="Vlasnik"
                  checked={member.businessRole === "OWNER"}
                  disabled={saving !== null}
                  onCheckedChange={setOwner}
                />
                {member.businessRole !== "OWNER" && (
                  <RoleToggle
                    label={`Voditelj: ${locationId ? "ova lokacija" : ""}`}
                    checked={member.locationRole === "MANAGER"}
                    disabled={saving !== null}
                    onCheckedChange={setLocationManager}
                  />
                )}
              </div>
            )}
            {member.businessRole !== "OWNER" && (
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="group w-full gap-2 sm:w-auto"
                >
                  <ShieldCheck className="size-4" />
                  Ovlasti
                  {customPermissionCount > 0 && (
                    <span className="rounded-full bg-primary/10 px-1.5 text-[10px] font-semibold text-primary">
                      {customPermissionCount}
                    </span>
                  )}
                  <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
                </Button>
              </CollapsibleTrigger>
            )}
          </div>
        </CardHeader>
        {member.businessRole === "OWNER" ? (
          <CardContent>
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Vlasnik ima sve poslovne i lokacijske ovlasti; posebne iznimke se
              ne primjenjuju.
            </p>
          </CardContent>
        ) : (
          <CollapsibleContent>
            <CardContent className="border-t pt-5">
              {member.workerLocations.length > 0 && (
                <p className="mb-4 flex items-center gap-1.5 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" />
                  {member.workerLocations.join(" · ")}
                </p>
              )}
              {member.canEditPermissions ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {member.permissions.map((permission) => (
                    <div
                      key={permission.key}
                      className="flex items-start justify-between gap-3 rounded-xl border p-3"
                    >
                      <div>
                        <p className="text-sm font-medium">
                          {permission.label}
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                          {permission.description}
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {permission.overrideEffect === "ALLOW"
                            ? "Posebno dopušteno"
                            : permission.overrideEffect === "DENY"
                              ? "Izričito zabranjeno"
                              : permission.defaultEnabled
                                ? "Uključeno u zadanoj ulozi"
                                : "Nije uključeno u zadanoj ulozi"}
                        </p>
                      </div>
                      <Switch
                        checked={permission.effectiveEnabled}
                        disabled={saving !== null}
                        onCheckedChange={(checked) =>
                          void updatePermission(permission, checked)
                        }
                      >
                        {saving === permission.key && (
                          <LoaderCircle className="size-3 animate-spin" />
                        )}
                      </Switch>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Nemate pravo mijenjati ovlasti ovog korisnika.
                </p>
              )}
            </CardContent>
          </CollapsibleContent>
        )}
      </Collapsible>
    </Card>
  );
}

function RoleToggle({
  label,
  checked,
  disabled,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-muted-foreground">
      {label}
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      />
    </label>
  );
}
