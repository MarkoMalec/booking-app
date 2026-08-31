"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { SaveButton, StepHint, StepStateBanner } from "../wizard-ui";
import type { WizardStepProps } from "../types";

/**
 * Contact details, saved through the business-profile endpoint.
 *
 * Only the three fields a client ever sees are shown. Legal name, OIB, VAT and
 * the billing addresses travel through untouched — they belong on an invoice,
 * not in somebody's first ten minutes with the product.
 */
export function ContactStep({ data, done, onSaved }: WizardStepProps) {
  const [contactEmail, setContactEmail] = useState(data.profile.contactEmail);
  const [contactPhone, setContactPhone] = useState(data.profile.contactPhone);
  const [address, setAddress] = useState(data.profile.address);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const email = contactEmail.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast.error("Provjerite e-mail adresu.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/business-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data.profile,
          contactEmail: email,
          contactPhone: contactPhone.trim(),
          address: address.trim(),
        }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Kontakt podaci su spremljeni.");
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
        doneLabel={`Klijenti vas mogu kontaktirati na ${data.profile.contactEmail || data.profile.contactPhone}.`}
        openLabel="Kontakt podaci još nisu upisani, pa u potvrdama termina stoji samo naziv poslovanja."
      />

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="wizard-contact-email">E-mail za klijente</Label>
          <Input
            id="wizard-contact-email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="salon@primjer.hr"
            className="h-11 text-base"
            value={contactEmail}
            disabled={saving}
            onChange={(event) => setContactEmail(event.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Ovdje vam klijent može odgovoriti na potvrdu termina.
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="wizard-contact-phone">Telefon</Label>
          <Input
            id="wizard-contact-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+385 91 234 5678"
            className="h-11 text-base"
            value={contactPhone}
            disabled={saving}
            onChange={(event) => setContactPhone(event.target.value)}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="wizard-contact-address">Adresa</Label>
        <Input
          id="wizard-contact-address"
          autoComplete="street-address"
          placeholder="Ilica 1, 10000 Zagreb"
          className="h-11 text-base"
          value={address}
          disabled={saving}
          onChange={(event) => setAddress(event.target.value)}
        />
      </div>

      <SaveButton saving={saving} onClick={save}>
        Spremi kontakt
      </SaveButton>

      <StepHint>
        Pravni podaci — naziv tvrtke, OIB, adresa za račune — nalaze se na punoj
        stranici „Podaci o poslovanju”. Nisu potrebni za rezervacije.
      </StepHint>
    </div>
  );
}
