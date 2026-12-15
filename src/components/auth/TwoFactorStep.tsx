"use client";

import { useState, useTransition } from "react";
import { ArrowLeft, Loader2, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { CodeInput, useCodeEntry, useCooldown } from "~/components/auth/CodeInput";
import { FormError } from "~/components/auth/FormError";
import {
  cancelLogin,
  sendLoginEmailCode,
  verifyLoginCode,
  type TwoFactorChallenge,
} from "~/app/actions/auth/login";
import { EMAIL_RESEND_SECONDS } from "~/schema/login";

const linkButton =
  "inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[#183126]/60 transition-colors hover:bg-[#183126]/5 hover:text-[#183126] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#d86f3d]/40 active:scale-[0.97] disabled:opacity-40";

/** Sign-in, step two: the six-digit code from the app or from an e-mail. */
export function TwoFactorStep({
  email,
  remember,
  challenge,
  onSuccess,
  onRestart,
}: {
  email: string;
  remember: boolean;
  challenge: TwoFactorChallenge;
  onSuccess: () => void;
  /** Back to the password, optionally saying why. */
  onRestart: (error?: string) => void;
}) {
  const [method, setMethod] = useState<"app" | "email">(
    challenge.hasApp ? "app" : "email",
  );
  const [cooldown, setCooldown] = useCooldown(
    challenge.emailSent ? EMAIL_RESEND_SECONDS : 0,
  );
  const [sending, startSending] = useTransition();
  const entry = useCodeEntry(async (code) => {
    const result = await verifyLoginCode({ method, code });
    if ("success" in result) {
      onSuccess();
      return;
    }
    if ("restart" in result && result.restart) {
      onRestart(result.error);
      return;
    }
    return "error" in result ? result.error : undefined;
  });
  const [notice, setNotice] = useState(challenge.error);
  const error = entry.error ?? notice;

  const sendEmail = () => {
    setNotice(undefined);
    entry.setError(undefined);
    startSending(async () => {
      const result = await sendLoginEmailCode();
      if ("ok" in result) {
        setMethod("email");
        setCooldown(EMAIL_RESEND_SECONDS);
        entry.field.inputRef.current?.focus();
      } else if (result.restart) onRestart(result.error);
      else setNotice(result.error);
    });
  };

  return (
    <div>
      <span
        aria-hidden
        className="grid size-11 place-items-center rounded-xl bg-[#d86f3d]/10 text-[#d86f3d]"
      >
        <ShieldCheck className="size-5" />
      </span>
      <h1 className="mt-4 text-[1.75rem] leading-tight font-semibold tracking-[-0.045em] text-[#183126]">
        Potvrdite da ste to vi
      </h1>
      <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/60">
        {method === "app" ? (
          "Upišite šesteroznamenkasti kod iz aplikacije za autentifikaciju."
        ) : (
          <>
            Poslali smo kod na{" "}
            <span className="font-medium break-all text-[#183126]">{email}</span>
            . Vrijedi 10 minuta.
          </>
        )}
      </p>

      <div className="mt-7 grid justify-items-center gap-3">
        <CodeInput {...entry.field} autoFocus />
        <p
          aria-live="polite"
          className="flex h-5 items-center gap-2 text-sm text-[#183126]/55"
        >
          {entry.pending && (
            <>
              <Loader2 className="size-4 animate-spin motion-reduce:animate-none" />
              Provjeravamo…
            </>
          )}
        </p>
      </div>

      <FormError message={error} className="mt-2" />

      {remember && (
        <p className="mt-4 text-center text-xs text-[#183126]/45">
          Ovaj preglednik nećemo pitati za kod sljedećih 90 dana.
        </p>
      )}

      <div className="mt-5 flex flex-col items-start gap-1 border-t border-[#183126]/10 pt-4">
        {method === "email" ? (
          <button
            type="button"
            className={linkButton}
            disabled={sending || cooldown > 0}
            onClick={sendEmail}
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
            {cooldown > 0 ? `Novi kod za ${cooldown} s` : "Pošalji novi kod"}
          </button>
        ) : (
          <button
            type="button"
            className={linkButton}
            disabled={sending}
            onClick={sendEmail}
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
            Nemam mobitel uz sebe, pošalji kod na email
          </button>
        )}
        {method === "email" && challenge.hasApp && (
          <button
            type="button"
            className={linkButton}
            onClick={() => {
              setMethod("app");
              entry.setError(undefined);
              entry.field.inputRef.current?.focus();
            }}
          >
            <Smartphone className="size-4" />
            Koristi aplikaciju za autentifikaciju
          </button>
        )}
        <button
          type="button"
          className={linkButton}
          onClick={() => {
            void cancelLogin();
            onRestart();
          }}
        >
          <ArrowLeft className="size-4" />
          Natrag na prijavu
        </button>
      </div>
    </div>
  );
}
