"use client";

import { useState, useTransition } from "react";
import { LoaderCircle, MailCheck, Send } from "lucide-react";
import { resendEmailVerification } from "~/app/actions/auth/resend-verification";
import { Button } from "~/components/ui/button";

/** "Pošalji email ponovno" for someone whose verification link never arrived. */
export function ResendVerificationButton() {
  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const resend = () =>
    startTransition(async () => {
      const result = await resendEmailVerification();
      setFeedback(
        result.success
          ? { ok: true, message: result.message }
          : { ok: false, message: result.error },
      );
    });

  return (
    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="w-full bg-background/70 sm:w-auto"
        disabled={pending || feedback?.ok === true}
        onClick={resend}
      >
        {pending ? (
          <LoaderCircle className="size-4 animate-spin" />
        ) : feedback?.ok ? (
          <MailCheck className="size-4" />
        ) : (
          <Send className="size-4" />
        )}
        {feedback?.ok ? "Email je poslan" : "Pošalji email ponovno"}
      </Button>
      {feedback && (
        <p
          role="status"
          className={`text-xs ${feedback.ok ? "opacity-80" : "font-medium text-destructive"}`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
