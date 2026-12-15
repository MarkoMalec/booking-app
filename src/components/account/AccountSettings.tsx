"use client";

import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import {
  BadgeCheck,
  Loader2,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { SettingsCard } from "~/components/admin/settings/SettingsForm";
import { ConfirmDialog } from "~/components/admin/page/ConfirmDialog";
import { TwoFactorSetup } from "~/components/account/TwoFactorSetup";
import {
  changePassword,
  disableTwoFactor,
  removeAuthenticator,
  updateProfile,
} from "~/app/actions/account";
import {
  ChangePasswordResolver,
  type ChangePasswordSchema,
} from "~/schema/register";

export type AccountUser = {
  name: string;
  email: string;
  emailVerified: boolean;
  /** ISO date two-step sign-in was turned on, or null. */
  twoFactorSince: string | null;
  hasApp: boolean;
};

export function AccountSettings({ user }: { user: AccountUser }) {
  return (
    <div className="space-y-6">
      <ProfileCard user={user} />
      <TwoFactorCard user={user} />
      <PasswordCard />
    </div>
  );
}

function ProfileCard({ user }: { user: AccountUser }) {
  const [name, setName] = useState(user.name);
  const [saving, startSaving] = useTransition();
  const dirty = name.trim() !== user.name && name.trim().length >= 2;

  const save = () =>
    startSaving(async () => {
      const result = await updateProfile({ name });
      if ("error" in result) toast.error(result.error);
      else toast.success("Ime je spremljeno.");
    });

  return (
    <SettingsCard title="Profil" description="Ime se prikazuje timu i u izborniku.">
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty) save();
        }}
      >
        <div className="grid gap-1.5">
          <Label htmlFor="account-name">Ime i prezime</Label>
          <Input
            id="account-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoComplete="name"
            maxLength={120}
           
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="account-email">Email</Label>
          <div className="flex min-w-0 items-center gap-2">
            <Input
              id="account-email"
              value={user.email}
              readOnly
              className="min-w-0 truncate text-muted-foreground"
            />
            {user.emailVerified && (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
                <BadgeCheck className="size-4" aria-hidden />
                Potvrđen
              </span>
            )}
          </div>
        </div>
        <div className="sm:col-span-2">
          <Button type="submit" disabled={!dirty || saving}>
            {saving && <Loader2 className="animate-spin" />}
            Spremi
          </Button>
        </div>
      </form>
    </SettingsCard>
  );
}

function PasswordCard() {
  const [saving, startSaving] = useTransition();
  const form = useForm<ChangePasswordSchema>({
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
    resolver: ChangePasswordResolver,
  });

  const submit = (values: ChangePasswordSchema) =>
    startSaving(async () => {
      const result = await changePassword(values);
      if ("error" in result) {
        form.setError("currentPassword", { message: result.error });
        return;
      }
      form.reset();
      toast.success("Lozinka je promijenjena.");
    });

  const fields = [
    { name: "currentPassword", label: "Trenutna lozinka", autoComplete: "current-password" },
    { name: "password", label: "Nova lozinka", autoComplete: "new-password" },
    { name: "confirmPassword", label: "Ponovite novu lozinku", autoComplete: "new-password" },
  ] as const;

  return (
    <SettingsCard
      title="Lozinka"
      description="Najmanje 10 znakova, sa slovima i brojkama."
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(submit)} className="grid gap-4 sm:max-w-md">
          {fields.map((field) => (
            <FormField
              key={field.name}
              control={form.control}
              name={field.name}
              render={({ field: input }) => (
                <FormItem className="grid gap-1.5">
                  <FormLabel>{field.label}</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      autoComplete={field.autoComplete}
                     
                      {...input}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <div>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              Promijeni lozinku
            </Button>
          </div>
        </form>
      </Form>
    </SettingsCard>
  );
}

type PasswordAction = "remove-app" | "disable";

function TwoFactorCard({ user }: { user: AccountUser }) {
  const enabled = !!user.twoFactorSince;
  // Kept outside the on/off branches: turning it on re-renders this card as
  // "on", and the dialog must stay open to show the "done" screen.
  const [setup, setSetup] = useState<"choose" | "app" | null>(null);
  const [confirming, setConfirming] = useState<PasswordAction | null>(null);

  const since = user.twoFactorSince
    ? new Date(user.twoFactorSince).toLocaleDateString("hr-HR", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <SettingsCard
      title="Dvostruka provjera"
      description="Uz lozinku, pri prijavi s novog preglednika tražimo i šesteroznamenkasti kod. Tko dozna vašu lozinku, bez koda ne može ući."
    >
      {enabled ? (
        <div className="grid gap-3">
          <p className="flex items-center gap-2 text-sm font-medium text-primary">
            <ShieldCheck className="size-5 shrink-0" aria-hidden />
            Uključena od {since}
          </p>
          <MethodRow
            icon={Smartphone}
            title="Aplikacija za autentifikaciju"
            status={user.hasApp ? "Povezana" : "Nije povezana"}
            action={
              user.hasApp ? (
                <Button variant="outline" onClick={() => setConfirming("remove-app")}>
                  Ukloni
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setSetup("app")}>
                  Poveži
                </Button>
              )
            }
          />
          <MethodRow
            icon={Mail}
            title="Kod na email"
            status={
              user.hasApp
                ? "Rezervni način, kad mobitel nije pri ruci"
                : `Šaljemo ga na ${user.email}`
            }
          />
          <div>
            <Button
              variant="destructive"
              onClick={() => setConfirming("disable")}
            >
              Isključi dvostruku provjeru
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4 rounded-lg border border-info/25 bg-info/10 p-4 sm:flex-row sm:items-center">
          <ShieldAlert className="size-6 shrink-0 self-start text-info sm:self-center" aria-hidden />
          <p className="flex-1 text-sm">
            <span className="font-semibold">Račun je zaštićen samo lozinkom.</span>{" "}
            <span className="text-muted-foreground">
              Uključivanje traje manje od minute.
            </span>
          </p>
          <Button className="shrink-0" onClick={() => setSetup("choose")}>
            Uključi
          </Button>
        </div>
      )}

      <Dialog open={setup !== null} onOpenChange={(open) => !open && setSetup(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {setup === "app" ? "Povežite aplikaciju" : "Uključite dvostruku provjeru"}
            </DialogTitle>
            <DialogDescription>
              {setup === "app"
                ? "Kod iz aplikacije postaje glavni način; email ostaje rezerva."
                : "Odaberite kako želite primati kod za prijavu."}
            </DialogDescription>
          </DialogHeader>
          {setup && (
            <TwoFactorSetup
              email={user.email}
              startWith={setup}
              onDone={() => setSetup(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      <PasswordConfirm
        action={confirming}
        onClose={() => setConfirming(null)}
      />
    </SettingsCard>
  );
}

function MethodRow({
  icon: Icon,
  title,
  status,
  action,
}: {
  icon: typeof Mail;
  title: string;
  status: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border p-3">
      <span className="grid size-10 shrink-0 place-items-center self-start rounded-lg bg-muted text-muted-foreground sm:self-center">
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{title}</p>
        <p className="truncate text-sm text-muted-foreground">{status}</p>
      </div>
      {action}
    </div>
  );
}

const PASSWORD_ACTIONS: Record<
  PasswordAction,
  {
    title: string;
    description: string;
    confirm: string;
    run: (password: string) => ReturnType<typeof disableTwoFactor>;
    done: string;
  }
> = {
  "remove-app": {
    title: "Ukloniti aplikaciju?",
    description: "Kod za prijavu stizat će na email. Upišite lozinku za potvrdu.",
    confirm: "Ukloni aplikaciju",
    run: removeAuthenticator,
    done: "Aplikacija je uklonjena.",
  },
  disable: {
    title: "Isključiti dvostruku provjeru?",
    description:
      "Za prijavu će opet biti dovoljna samo lozinka. Upišite lozinku za potvrdu.",
    confirm: "Isključi",
    run: disableTwoFactor,
    done: "Dvostruka provjera je isključena.",
  },
};

/** Every change that weakens sign-in asks for the password again. */
function PasswordConfirm({
  action,
  onClose,
}: {
  action: PasswordAction | null;
  onClose: () => void;
}) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  // Keeps the text while the dialog animates out.
  const [last, setLast] = useState<PasswordAction>("disable");
  if (action && action !== last) setLast(action);
  const copy = PASSWORD_ACTIONS[action ?? last];

  const close = () => {
    setPassword("");
    setError(undefined);
    onClose();
  };

  return (
    <ConfirmDialog
      open={action !== null}
      onOpenChange={(open) => !open && close()}
      title={copy.title}
      description={copy.description}
      confirmLabel={copy.confirm}
      destructive
      confirmDisabled={!password}
      onConfirm={async () => {
        const result = await copy.run(password);
        if ("error" in result) {
          setError(result.error);
          throw new Error(result.error);
        }
        toast.success(copy.done);
        close();
      }}
    >
      <div className="grid gap-1.5">
        <Label htmlFor="confirm-password">Lozinka</Label>
        <Input
          id="confirm-password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
            setError(undefined);
          }}
          aria-invalid={!!error}
         
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
