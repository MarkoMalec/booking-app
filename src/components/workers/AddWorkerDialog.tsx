"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CheckCircle2, KeyRound, Loader2, Mail, UserPlus2 } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import { Form } from "~/components/ui/form";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import { cn } from "~/lib/utils";
import AddWorkerForm from "../forms/workers/AddWorkerForm";
import WorkerFormInput from "../forms/workers/WorkerFormInput";

type Mode = "invite" | "create";
type LocationOption = { id: string; name: string };

const MODES = [
  {
    value: "invite",
    icon: Mail,
    title: "Pošalji pozivnicu",
    text: "Djelatnik dobiva e-mail i sam postavlja lozinku.",
  },
  {
    value: "create",
    icon: KeyRound,
    title: "Kreiraj račun",
    text: "Vi postavljate lozinku i predajete mu pristup.",
  },
] as const;

/**
 * Adds a worker by e-mail invitation (default) or by opening the account
 * directly. Either way they join the chosen location, which starts as the
 * location being viewed.
 */
const AddWorkerDialog = ({
  locations,
  defaultLocationId,
}: {
  locations: LocationOption[];
  defaultLocationId: string;
}) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("invite");
  const [locationId, setLocationId] = useState(defaultLocationId);
  const [sentTo, setSentTo] = useState<string>();
  const location = locations.find((entry) => entry.id === locationId);

  const handleOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setMode("invite");
      setLocationId(defaultLocationId);
      setSentTo(undefined);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger render={<Button className="w-full sm:w-auto" />}>
        <UserPlus2 className="size-4" />
        Novi djelatnik
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-lg">
        {sentTo ? (
          <InvitationSent
            email={sentTo}
            locationName={location?.name}
            onAnother={() => setSentTo(undefined)}
          />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Dodaj djelatnika</DialogTitle>
              <DialogDescription>
                {locations.length > 1
                  ? "Odaberite kako ga želite dodati i na kojoj lokaciji radi."
                  : `Odaberite kako ga želite dodati. Radit će na lokaciji ${location?.name ?? ""}.`}
              </DialogDescription>
            </DialogHeader>

            <div
              role="radiogroup"
              aria-label="Način dodavanja"
              className="grid gap-2 sm:grid-cols-2"
            >
              {MODES.map((option) => {
                const selected = mode === option.value;
                const Icon = option.icon;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setMode(option.value)}
                    className={cn(
                      "flex items-start gap-3 rounded-xl border p-3 text-left transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                      selected
                        ? "border-primary bg-primary/5"
                        : "hover:bg-muted/60",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        selected
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-medium">
                        {option.title}
                      </span>
                      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                        {option.text}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            {locations.length > 1 && (
              <div className="grid gap-2">
                <Label htmlFor="new-worker-location">Lokacija</Label>
                <Select
                  value={locationId}
                  onValueChange={(value) => value && setLocationId(value)}
                  items={locations.map((entry) => ({
                    value: entry.id,
                    label: <>{entry.name}</>,
                  }))}
                >
                  <SelectTrigger id="new-worker-location" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((entry) => (
                      <SelectItem key={entry.id} value={entry.id}>
                        {entry.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {mode === "invite" ? (
              <InviteWorkerForm
                locationId={locationId}
                onSent={setSentTo}
                onCancel={() => setOpen(false)}
              />
            ) : (
              <AddWorkerForm
                locationId={locationId}
                onSuccess={() => setOpen(false)}
                onCancel={() => setOpen(false)}
              />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};

const inviteSchema = z.object({
  email: z.string().trim().email({ message: "Ova e-mail adresa nije ispravna." }),
  name: z.string().trim().max(100).optional(),
});

function InviteWorkerForm({
  locationId,
  onSent,
  onCancel,
}: {
  locationId: string;
  onSent: (email: string) => void;
  onCancel: () => void;
}) {
  const form = useForm<z.infer<typeof inviteSchema>>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: "", name: "" },
  });
  const { isMutating, doFetch } = useMutatingFetch();

  const onSubmit = (values: z.infer<typeof inviteSchema>) =>
    doFetch(
      "/api/admin/worker-invitations",
      {
        method: "POST",
        body: JSON.stringify({ ...values, locationId }),
      },
      { onSuccessCallback: () => onSent(values.email.trim()), refresh: true },
    );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <WorkerFormInput
          control={form.control}
          name="email"
          type="email"
          label="E-mail"
          placeholder="ime@primjer.hr"
        />
        <WorkerFormInput
          control={form.control}
          name="name"
          type="text"
          label="Ime (neobavezno)"
          placeholder="Pozdravit ćemo ga imenom u e-mailu"
        />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel}>
            Odustani
          </Button>
          <Button type="submit" disabled={isMutating}>
            {isMutating ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Mail className="size-4" />
            )}
            Pošalji pozivnicu
          </Button>
        </div>
      </form>
    </Form>
  );
}

function InvitationSent({
  email,
  locationName,
  onAnother,
}: {
  email: string;
  locationName?: string;
  onAnother: () => void;
}) {
  return (
    <>
      <DialogHeader className="items-center text-center sm:items-center sm:text-center">
        <span className="mb-1 flex size-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
          <CheckCircle2 className="size-6" />
        </span>
        <DialogTitle>Pozivnica je poslana</DialogTitle>
        <DialogDescription>
          Poslali smo poveznicu na <strong>{email}</strong>. Vrijedi 7 dana.
          Kada je prihvati, pojavit će se među djelatnicima
          {locationName ? ` lokacije ${locationName}` : ""}.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter className="sm:justify-center">
        <Button variant="outline" onClick={onAnother}>
          Pozovi još nekoga
        </Button>
        <DialogClose render={<Button />}>Gotovo</DialogClose>
      </DialogFooter>
    </>
  );
}

export default AddWorkerDialog;
