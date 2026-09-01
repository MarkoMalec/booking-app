"use client";

import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { hr } from "date-fns/locale";
import { MailWarning, RotateCw, ShieldCheck } from "lucide-react";
import { Button } from "~/components/ui/button";
import { useTaskCenter } from "~/components/task-center";
import { EMAIL_TEMPLATE_LABELS } from "~/lib/email/design";
import type { EmailTemplateType } from "~/lib/email/design";

/**
 * Every client this business tried and failed to notify.
 *
 * The list only ever shrinks: a message that finally gets through — retried
 * here, retried by the sweep, or sent again by the action that first produced
 * it — removes its own row.
 */

export type NotificationFailureRow = {
  id: string;
  kind: EmailTemplateType;
  recipient: string | null;
  reason: string;
  detail: string | null;
  attempts: number;
  retryable: boolean;
  locationName: string;
  lastAttemptAt: string;
  nextAttemptAt: string | null;
};

const REASON_LABELS: Record<string, string> = {
  SEND_FAILED: "Davatelj e-pošte nije prihvatio poruku.",
  NOT_CONFIGURED: "Slanje e-maila nije konfigurirano na poslužitelju.",
  NOT_FOUND: "Podaci o terminu više nisu dostupni.",
};

async function retryFailure(id: string) {
  const response = await fetch(
    `/api/admin/notifications/${encodeURIComponent(id)}/retry`,
    { method: "POST" },
  );
  const body = (await response.json()) as { error?: string };
  if (!response.ok) {
    throw new Error(body.error ?? "Ponovno slanje nije uspjelo.");
  }
}

export function NotificationFailureList({
  failures,
  showLocation,
}: {
  failures: NotificationFailureRow[];
  showLocation: boolean;
}) {
  const router = useRouter();
  const { track } = useTaskCenter();

  const retry = (failure: NotificationFailureRow) => {
    void track(
      async () => {
        await retryFailure(failure.id);
        router.refresh();
      },
      {
        title: "Ponovno slanje obavijesti",
        detail: failure.recipient ?? undefined,
        retryable: true,
      },
    );
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 py-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Neisporučene obavijesti</h1>
        <p className="text-muted-foreground">
          Poruke koje klijent nikada nije primio. Sve što se u međuvremenu
          uspješno pošalje nestaje s ovog popisa samo od sebe.
        </p>
      </header>

      {failures.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed p-10 text-center">
          <ShieldCheck className="size-6 text-primary" />
          <p className="font-medium">Sve obavijesti su isporučene.</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            Ako neka poruka ne stigne do klijenta, pojavit će se ovdje i u
            bočnom izborniku dok je ne riješite.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {failures.map((failure) => (
            <li
              key={failure.id}
              className="rounded-2xl border border-destructive/30 bg-destructive/[0.03] p-4"
            >
              <div className="flex flex-wrap items-start gap-3">
                <MailWarning className="mt-0.5 size-5 shrink-0 text-destructive" />
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-medium">
                    {EMAIL_TEMPLATE_LABELS[failure.kind].name}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {failure.recipient ?? "Nepoznat primatelj"}
                    {showLocation ? ` · ${failure.locationName}` : ""}
                  </p>
                  <p className="text-sm text-destructive">
                    {REASON_LABELS[failure.reason] ?? failure.reason}
                    {failure.detail ? ` (${failure.detail})` : ""}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {failure.attempts === 1
                      ? "1 pokušaj"
                      : `${failure.attempts} pokušaja`}
                    {" · zadnji "}
                    {formatDistanceToNow(new Date(failure.lastAttemptAt), {
                      addSuffix: true,
                      locale: hr,
                    })}
                    {failure.nextAttemptAt
                      ? " · sljedeći pokušaj slijedi automatski"
                      : ""}
                  </p>
                </div>
                {failure.retryable ? (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => retry(failure)}
                  >
                    <RotateCw className="size-3.5" />
                    Pošalji ponovno
                  </Button>
                ) : (
                  <p className="max-w-[15rem] text-xs text-muted-foreground">
                    Ovu poruku treba poslati ručno — sadržaj se ne može
                    rekonstruirati iz spremljenih podataka.
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
