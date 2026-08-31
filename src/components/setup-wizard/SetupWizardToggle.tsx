"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Button } from "~/components/ui/button";
import { Switch } from "~/components/ui/switch";

/**
 * The switch that brings the setup guide back.
 *
 * The counterpart to "Zatvori vodič" and "Završi vodič", which both hide it.
 * Somebody who dismissed the guide on their first day and wants it in week
 * three has exactly one place to look, and it says so on the guide's own last
 * screen.
 */
export function SetupWizardToggle({
  active,
  completed,
  href,
}: {
  active: boolean;
  /** True once the guide was finished rather than merely closed. */
  completed: boolean;
  href: string;
}) {
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const toggle = async (next: boolean) => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/setup-wizard", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: next ? "reopen" : "dismiss" }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error ?? "Promjena nije uspjela.");
      toast.success(
        next
          ? "Vodič je uključen i vidljiv u izborniku."
          : "Vodič je uklonjen iz izbornika.",
      );
      router.refresh();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Promjena nije uspjela.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center">
      <Image
        src="/assets/sloth-poses/sloth-wizard.png"
        alt=""
        aria-hidden
        width={160}
        height={160}
        className="size-14 shrink-0 select-none object-contain"
      />

      <div className="min-w-0 flex-1">
        <h3 className="text-lg font-semibold">Vodič za postavljanje</h3>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {active
            ? "Vodič je uključen i stoji na vrhu izbornika. Vodi vas kroz sve što treba postaviti prije prve rezervacije."
            : completed
              ? "Vodič ste završili. Uključite ga ponovno kad god želite proći postavke iznova."
              : "Vodič je isključen. Uključite ga da vas ponovno provede kroz postavljanje."}
        </p>
        {active && (
          <Button asChild variant="link" className="mt-1 h-auto p-0">
            <Link href={href}>
              Otvori vodič
              <ArrowRight className="size-4" />
            </Link>
          </Button>
        )}
      </div>

      <label className="flex shrink-0 cursor-pointer items-center gap-3">
        <span className="text-sm font-medium">
          {active ? "Uključen" : "Isključen"}
        </span>
        {saving ? (
          <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
        ) : (
          <Switch
            checked={active}
            disabled={saving}
            onCheckedChange={toggle}
            aria-label="Prikaži vodič za postavljanje u izborniku"
          />
        )}
      </label>
    </div>
  );
}
