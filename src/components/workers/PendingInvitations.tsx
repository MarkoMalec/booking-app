"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { hr } from "date-fns/locale";
import { Loader2, Mail, RotateCw, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card } from "~/components/ui/card";
import type { PendingWorkerInvitation } from "~/lib/workers/invitations";

/** Invitations sent but not yet accepted; each can be resent or withdrawn. */
export function PendingInvitations({
  invitations,
  showLocation,
}: {
  invitations: PendingWorkerInvitation[];
  showLocation: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string>();
  if (invitations.length === 0) return null;

  const run = async (
    id: string,
    request: () => Promise<Response>,
    success: string,
  ) => {
    setBusy(id);
    try {
      const response = await request();
      const body = (await response.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!response.ok) throw new Error(body.error);
      toast.success(success);
      router.refresh();
    } catch (error) {
      toast.error(
        (error instanceof Error && error.message) ||
          "Radnja nije uspjela. Pokušajte ponovno.",
      );
    } finally {
      setBusy(undefined);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <Mail className="size-4 text-muted-foreground" />
        <h2 className="text-sm font-medium">Pozivnice na čekanju</h2>
        <Badge variant="neutral">{invitations.length}</Badge>
      </div>
      <ul className="divide-y">
        {invitations.map((invitation) => {
          const expired = new Date(invitation.expiresAt) <= new Date();
          const pending = busy === invitation.id;
          return (
            <li
              key={invitation.id}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed bg-muted/40 text-muted-foreground">
                  <Mail className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-medium">
                    {invitation.name ?? invitation.email}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {invitation.name ? `${invitation.email} · ` : ""}
                    {showLocation ? `${invitation.locationName} · ` : ""}
                    Poslano{" "}
                    {formatDistanceToNow(new Date(invitation.createdAt), {
                      addSuffix: true,
                      locale: hr,
                    })}
                    {invitation.inviterName
                      ? ` · ${invitation.inviterName}`
                      : ""}
                  </p>
                </div>
              </div>
              {expired ? (
                <Badge variant="warn">Istekla</Badge>
              ) : (
                <Badge variant="neutral">
                  Istječe{" "}
                  {formatDistanceToNow(new Date(invitation.expiresAt), {
                    addSuffix: true,
                    locale: hr,
                  })}
                </Badge>
              )}
              <div className="flex gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  onClick={() =>
                    run(
                      invitation.id,
                      () =>
                        fetch("/api/admin/worker-invitations", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            email: invitation.email,
                            name: invitation.name ?? "",
                            locationId: invitation.locationId,
                          }),
                        }),
                      `Pozivnica je ponovno poslana na ${invitation.email}.`,
                    )
                  }
                >
                  {pending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <RotateCw className="size-4" />
                  )}
                  Pošalji ponovno
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={pending}
                  aria-label={`Povuci pozivnicu za ${invitation.email}`}
                  className="text-muted-foreground hover:text-destructive"
                  onClick={() =>
                    run(
                      invitation.id,
                      () =>
                        fetch(
                          `/api/admin/worker-invitations/${invitation.id}`,
                          { method: "DELETE" },
                        ),
                      "Pozivnica je povučena.",
                    )
                  }
                >
                  <X className="size-4" />
                  Povuci
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
