"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  DEFAULT_BRAND_IDENTITY,
  type BrandIdentity,
} from "~/lib/branding/identity";
import { SaveButton, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps } from "../types";

/**
 * Brand colours and logo, kept to the two colours that actually change what a
 * client sees: the header/button colour and the accent beside it. The full
 * palette, the third surface colour and the typography live on the Identitet
 * page; this step only ever edits the first two entries and leaves the rest of
 * the saved identity exactly as it found it.
 */
export function IdentityStep({ data, done, onSaved }: WizardStepProps) {
  const [identity, setIdentity] = useState<BrandIdentity>(data.identity);
  const [saving, setSaving] = useState(false);

  const colorAt = (index: number) =>
    identity.colors[index]?.value ??
    DEFAULT_BRAND_IDENTITY.colors[index]?.value ??
    "#183126";

  const setColorAt = (index: number, value: string) =>
    setIdentity((current) => {
      const colors = [...current.colors];
      const existing =
        colors[index] ?? DEFAULT_BRAND_IDENTITY.colors[index] ?? null;
      if (!existing) return current;
      colors[index] = { ...existing, value };
      return { ...current, colors };
    });

  const save = async () => {
    const logoUrl = identity.logoUrl.trim();
    if (logoUrl && !/^https?:\/\/\S+$/i.test(logoUrl)) {
      toast.error("Poveznica do logotipa mora počinjati s https://");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/brand-identity", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...identity, logoUrl }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Boje i logotip su spremljeni.");
      onSaved();
    } catch (cause) {
      toast.error(
        cause instanceof Error ? cause.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <StepStateBanner
        done={done}
        doneLabel="Vaše boje su spremljene i koriste se u e-mail porukama."
        openLabel="Zasad se koriste zadane Sloth boje. Možete ih zamijeniti svojima."
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <ColorField
          id="wizard-brand-primary"
          label="Glavna boja"
          description="Zaglavlje i gumbi u e-mail porukama."
          value={colorAt(0)}
          disabled={saving}
          onChange={(value) => setColorAt(0, value)}
        />
        <ColorField
          id="wizard-brand-accent"
          label="Boja naglaska"
          description="Istaknuti detalji, npr. datum termina."
          value={colorAt(1)}
          disabled={saving}
          onChange={(value) => setColorAt(1, value)}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="wizard-brand-logo">
          Poveznica do logotipa{" "}
          <span className="font-normal text-muted-foreground">
            (nije obavezna)
          </span>
        </Label>
        <Input
          id="wizard-brand-logo"
          spellCheck={false}
          inputMode="url"
          placeholder="https://…/logo.png"
          className="h-11 text-base"
          value={identity.logoUrl}
          disabled={saving}
          onChange={(event) =>
            setIdentity({ ...identity, logoUrl: event.target.value })
          }
        />
        <p className="text-xs text-muted-foreground">
          Javno dostupna PNG ili SVG datoteka. Ako je ostavite praznu, koristi
          se naziv poslovanja.
        </p>
      </div>

      <Preview
        businessName={data.businessName}
        primary={colorAt(0)}
        accent={colorAt(1)}
        logoUrl={identity.logoUrl.trim()}
      />

      <SaveButton saving={saving} onClick={save}>
        Spremi izgled
      </SaveButton>

      <StepHint>
        Izgled javne booking forme postavlja se posebno, u „Izgled booking
        forme”. Ondje forma po zadanome preuzima upravo ove boje.
      </StepHint>
    </div>
  );
}

function ColorField({
  id,
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  description: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          id={id}
          type="color"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="size-11 shrink-0 cursor-pointer rounded-lg border bg-background p-1 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <Input
          aria-label={`${label} — HEX vrijednost`}
          value={value}
          spellCheck={false}
          disabled={disabled}
          className="h-11 w-32 text-base uppercase tabular-nums"
          onChange={(event) => {
            const next = event.target.value.trim().toUpperCase();
            if (/^#[0-9A-F]{0,6}$/.test(next)) onChange(next);
          }}
        />
      </div>
      <p className="text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

/** A stand-in for the confirmation e-mail, so a colour choice has a consequence. */
function Preview({
  businessName,
  primary,
  accent,
  logoUrl,
}: {
  businessName: string;
  primary: string;
  accent: string;
  logoUrl: string;
}) {
  return (
    <figure className="overflow-hidden rounded-xl border">
      <figcaption className="border-b bg-muted/30 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Ovako izgleda potvrda termina
      </figcaption>
      <div
        className="px-5 py-4 text-center"
        style={{ backgroundColor: primary }}
      >
        {logoUrl ? (
          // Arbitrary customer-hosted URL: `next/image` would need every such
          // host allow-listed, so this one stays a plain <img>.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            className="mx-auto h-8 object-contain"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        ) : (
          <span className="text-lg font-semibold text-white">
            {businessName}
          </span>
        )}
      </div>
      <div className="space-y-2 bg-white px-5 py-5 text-[#1f2937]">
        <p className="text-sm">Vaš termin je potvrđen:</p>
        <p className="text-lg font-semibold" style={{ color: accent }}>
          petak, 12. rujna u 10:00
        </p>
        <span
          className="inline-block rounded-lg px-4 py-2 text-sm font-medium text-white"
          style={{ backgroundColor: primary }}
        >
          Pogledaj termin
        </span>
      </div>
    </figure>
  );
}
