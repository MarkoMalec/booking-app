"use client";

import { useTransition } from "react";
import { signOut } from "next-auth/react";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "~/components/ui/button";
import { authSubmitClass } from "~/components/auth/auth-ui";

/** The invitation is for a new account, so a signed-in visitor steps out first. */
export function SignOutToContinue({
  invitedEmail,
  currentEmail,
}: {
  invitedEmail: string;
  currentEmail: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <div className="mt-7">
      <p className="rounded-xl border border-[#183126]/10 bg-[#f3ecdd]/45 p-3.5 text-sm leading-relaxed text-[#183126]/70">
        Pozivnica je za <strong>{invitedEmail}</strong>, a prijavljeni ste kao{" "}
        <strong>{currentEmail}</strong>. Odjavite se kako biste otvorili novi
        račun.
      </p>
      <Button
        type="button"
        disabled={pending}
        className={authSubmitClass}
        onClick={() =>
          startTransition(() =>
            signOut({ redirectTo: window.location.pathname }),
          )
        }
      >
        {pending ? <Loader2 className="animate-spin" /> : <LogOut />}
        Odjavi se i nastavi
      </Button>
    </div>
  );
}
