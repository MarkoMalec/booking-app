"use client";

import { useState } from "react";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { Home, LoaderCircle, MapPin, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";

type Assignment = {
  id: string;
  locationId: string;
  locationName: string;
  kind: "HOME" | "REGULAR";
};

export function WorkerLocationAssignments({
  workerId,
  assignments,
  locations,
}: {
  workerId: number;
  assignments: Assignment[];
  locations: Array<{ id: string; name: string }>;
}) {
  const [locationId, setLocationId] = useState("");
  const [kind, setKind] = useState<"HOME" | "REGULAR">("REGULAR");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<Assignment | null>(null);
  const router = useRouter();
  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/workers/${workerId}/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ locationId, kind }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Dodjela nije uspjela.");
      toast.success(
        kind === "HOME"
          ? "Matična lokacija je promijenjena."
          : "Lokacija je dodijeljena.",
      );
      setLocationId("");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Dodjela nije uspjela.",
      );
    } finally {
      setSaving(false);
    }
  };
  const remove = async (assignment: Assignment) => {
    setSaving(true);
    try {
      const response = await fetch(
        `/api/admin/workers/${workerId}/assignments`,
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ assignmentId: assignment.id }),
        },
      );
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Uklanjanje nije uspjelo.");
      toast.success("Dodjela lokacije je uklonjena.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Uklanjanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Card className="shadow-xs">
      <CardHeader>
        <CardTitle className="text-lg">Redovne lokacije djelatnika</CardTitle>
        <CardDescription>
          Matična lokacija označava uobičajeno radno mjesto. Dodatne redovne
          lokacije ne mijenjaju matičnu; kratke zamjene vodite kroz Transfere.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          {assignments.map((assignment) => (
            <div
              key={assignment.id}
              className="flex items-center justify-between rounded-xl border p-3"
            >
              <p className="flex items-center gap-2 text-sm font-medium">
                {assignment.kind === "HOME" ? (
                  <Home className="size-4 text-primary" />
                ) : (
                  <MapPin className="size-4 text-primary" />
                )}
                {assignment.locationName}
                <span className="text-xs font-normal text-muted-foreground">
                  {assignment.kind === "HOME" ? "Matična" : "Redovna"}
                </span>
              </p>
              {assignment.kind === "REGULAR" && (
                <Button
                  size="icon"
                  variant="ghost"
                  disabled={saving}
                  aria-label="Ukloni dodjelu"
                  onClick={() => setRemoving(assignment)}
                >
                  <X className="size-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
        <div className="grid gap-2 border-t pt-4 sm:grid-cols-[1fr_160px_auto]">
          <Select value={locationId} onValueChange={setLocationId} items={[...locations.map((location) => ({ value: location.id, label: <>{location.name}</> }))]}>
            <SelectTrigger>
              <SelectValue placeholder="Odaberite lokaciju" />
            </SelectTrigger>
            <SelectContent>
              {locations.map((location) => (
                <SelectItem key={location.id} value={location.id}>
                  {location.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={kind}
            onValueChange={(value: "HOME" | "REGULAR") => setKind(value)} items={[{ value: "REGULAR", label: <>Redovna</> }, { value: "HOME", label: <>Nova matična</> }]}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="REGULAR">Redovna</SelectItem>
              <SelectItem value="HOME">Nova matična</SelectItem>
            </SelectContent>
          </Select>
          <Button disabled={saving || !locationId} onClick={() => void save()}>
            {saving ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            Dodijeli
          </Button>
        </div>
      </CardContent>
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Ukloniti dodjelu za ${removing?.locationName ?? ""}?`}
        description="Djelatnik više neće redovno raditi na toj lokaciji. Matična lokacija se ne mijenja."
        confirmLabel="Ukloni dodjelu"
        destructive
        onConfirm={() => (removing ? remove(removing) : undefined)}
      />
    </Card>
  );
}
