"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  CircleCheck,
  Copy,
  ExternalLink,
  Loader2,
  Mail,
  Smartphone,
} from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import {
  CodeInput,
  useCodeEntry,
  useCooldown,
} from "~/components/auth/CodeInput";
import {
  beginAppSetup,
  confirmTwoFactor,
  sendSetupEmailCode,
} from "~/app/actions/account";
import { EMAIL_RESEND_SECONDS } from "~/schema/login";

type AppKey = { secret: string; uri: string; qr: string };
type Step =
  | { name: "choose" }
  | { name: "app"; key: AppKey }
  | { name: "email" }
  | { name: "done"; method: "app" | "email" };

/**
 * Turning on two-step sign-in, in three taps: pick a method, prove it with a
 * code, done. Styled with theme tokens so it reads right both on the cream
 * sign-up card and in the dashboard, light or dark.
 */
export function TwoFactorSetup({
  email,
  startWith = "choose",
  onDone,
  chooseFooter,
}: {
  email: string;
  /** "app" skips the choice (e-mail is already on, the app is being added). */
  startWith?: "choose" | "app";
  onDone: () => void;
  /** Under the choice, e.g. "Preskoči" on sign-up. */
  chooseFooter?: ReactNode;
}) {
  const [step, setStep] = useState<Step>({ name: "choose" });
  const [starting, startStarting] = useTransition();
  const [startError, setStartError] = useState<string>();
  const [cooldown, setCooldown] = useCooldown();

  const startApp = () =>
    startStarting(async () => {
      setStartError(undefined);
      const result = await beginAppSetup();
      if ("error" in result) setStartError(result.error);
      else setStep({ name: "app", key: result });
    });

  const startEmail = () =>
    startStarting(async () => {
      setStartError(undefined);
      const result = await sendSetupEmailCode();
      if ("error" in result) {
        setStartError(result.error);
        return;
      }
      setCooldown(EMAIL_RESEND_SECONDS);
      setStep({ name: "email" });
    });

  // "Poveži aplikaciju" goes straight to the QR code. Once only: a second key
  // would replace the first in the cookie while the screen shows the first.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (startWith !== "app" || autoStarted.current) return;
    autoStarted.current = true;
    startApp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const method = step.name === "app" ? "app" : "email";
  const entry = useCodeEntry(async (code) => {
    const result = await confirmTwoFactor({ method, code });
    if ("error" in result) return result.error;
    setStep({ name: "done", method });
  });

  const back = () => {
    entry.setError(undefined);
    setStep({ name: "choose" });
  };

  if (step.name === "done") {
    return (
      <div className="grid justify-items-center gap-3 py-2 text-center">
        <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
          <CircleCheck className="size-6" aria-hidden />
        </span>
        <p className="text-lg font-semibold tracking-tight">
          Dvostruka provjera je uključena
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">
          {step.method === "app"
            ? "Pri prijavi s novog preglednika tražit ćemo kod iz aplikacije. Kad mobitel nije pri ruci, kod možete dobiti i na email."
            : `Pri prijavi s novog preglednika poslat ćemo kod na ${email}.`}
        </p>
        <Button className="mt-2 w-full sm:w-auto sm:px-8" onClick={onDone}>
          Gotovo
        </Button>
      </div>
    );
  }

  if (step.name === "choose") {
    if (startWith === "app") {
      return (
        <div className="grid min-h-40 place-items-center text-sm text-muted-foreground">
          {startError ?? (
            <Loader2 className="size-5 animate-spin" aria-label="Učitavanje" />
          )}
        </div>
      );
    }
    return (
      <div className="grid gap-3">
        <MethodOption
          icon={Smartphone}
          title="Aplikacija za autentifikaciju"
          badge="Preporučeno"
          description="Google Authenticator, Microsoft Authenticator, 1Password… Kod je uvijek pri ruci, i bez interneta."
          busy={starting}
          onClick={startApp}
        />
        <MethodOption
          icon={Mail}
          title="Kod na email"
          description={`Pri prijavi šaljemo kod na ${email}.`}
          busy={starting}
          onClick={startEmail}
        />
        <ErrorLine message={startError} />
        {chooseFooter}
      </div>
    );
  }

  return (
    <div className="grid gap-5">
      {step.name === "app" ? (
        <AppKeyInstructions appKey={step.key} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Poslali smo šesteroznamenkasti kod na{" "}
          <span className="font-medium break-all text-foreground">{email}</span>
          . Upišite ga ovdje.
        </p>
      )}

      <div className="grid justify-items-center gap-2">
        {step.name === "app" && (
          <p className="text-sm font-medium">
            Upišite kod koji aplikacija prikazuje
          </p>
        )}
        {/* The app step keeps the keyboard down: it would cover the QR code. */}
        <CodeInput {...entry.field} autoFocus={step.name === "email"} />
        <p
          aria-live="polite"
          className="flex h-5 items-center gap-2 text-sm text-muted-foreground"
        >
          {entry.pending && (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Provjeravamo…
            </>
          )}
        </p>
        <ErrorLine message={entry.error} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-1 border-t pt-3">
        {startWith === "choose" ? (
          <Button variant="ghost" onClick={back}>
            <ArrowLeft />
            Natrag
          </Button>
        ) : (
          <span />
        )}
        {step.name === "email" && (
          <Button
            variant="ghost"
            disabled={starting || cooldown > 0}
            onClick={startEmail}
          >
            {starting ? <Loader2 className="animate-spin" /> : <Mail />}
            {cooldown > 0 ? `Novi kod za ${cooldown} s` : "Pošalji novi kod"}
          </Button>
        )}
      </div>
    </div>
  );
}

function MethodOption({
  icon: Icon,
  title,
  badge,
  description,
  busy,
  onClick,
}: {
  icon: typeof Mail;
  title: string;
  badge?: string;
  description: string;
  busy: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center gap-3 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.98] disabled:opacity-60"
    >
      <span className="grid size-10 shrink-0 place-items-center self-start rounded-lg bg-primary/10 text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {title}
          {badge && <Badge variant="secondary">{badge}</Badge>}
        </span>
        <span className="mt-0.5 block text-sm text-muted-foreground">
          {description}
        </span>
      </span>
      <ChevronRight
        className="size-4 shrink-0 text-muted-foreground"
        aria-hidden
      />
    </button>
  );
}

function AppKeyInstructions({ appKey }: { appKey: AppKey }) {
  const [copied, setCopied] = useState(false);
  const grouped = appKey.secret.match(/.{1,4}/g)?.join(" ") ?? appKey.secret;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(appKey.secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard refused (permissions): the key stays selectable on screen.
    }
  };

  return (
    <div className="grid gap-4 sm:grid-cols-[auto_1fr] sm:items-center">
      {/* QR codes are always black on white, also in dark mode. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={appKey.qr}
        alt="QR kod za aplikaciju za autentifikaciju"
        width={176}
        height={176}
        className="mx-auto size-44 rounded-xl border bg-white p-2"
      />
      <div className="grid gap-3 text-sm">
        <p className="text-muted-foreground">
          Otvorite aplikaciju za autentifikaciju i skenirajte QR kod.
        </p>
        {/* On the phone itself a QR code can't be scanned: open the app directly. */}
        <Button
          variant="outline"
          nativeButton={false}
          render={<a href={appKey.uri} />}
          className="w-fit lg:hidden"
        >
          <ExternalLink />
          Dodaj u aplikaciju na ovom mobitelu
        </Button>
        <div>
          <p className="text-muted-foreground">Ili upišite ključ ručno:</p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 rounded-lg bg-muted px-3 py-2 font-mono text-[13px] tracking-wide break-all select-all">
              {grouped}
            </code>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              onClick={copy}
              aria-label={copied ? "Ključ je kopiran" : "Kopiraj ključ"}
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ErrorLine({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="text-center text-sm font-medium text-destructive"
    >
      {message}
    </p>
  );
}
