"use client";

import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { SettingsCard, SettingsForm } from "./settings/SettingsForm";

type BusinessProfile = {
  businessName: string;
  businessType: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  currency: string;
  legalName: string;
  oib: string;
  vatId: string;
  registeredAddress: string;
  billingAddress: string;
};

const BUSINESS_TYPES = [
  ["NAIL_SALON", "Salon za nokte"],
  ["BEAUTY_SALON", "Kozmetički salon"],
  ["BARBER_SHOP", "Barbershop"],
  ["HAIR_SALON", "Frizerski salon"],
  ["SPA", "Spa i wellness"],
  ["OTHER", "Ostalo"],
] as const;

export function BusinessProfileForm({
  initialValue,
}: {
  initialValue: BusinessProfile;
}) {
  return (
    <SettingsForm
      initial={initialValue}
      endpoint="/api/admin/settings/business-profile"
      savedMessage="Podaci o poslovanju su spremljeni."
      toPatch={(value) => value}
    >
      {(value, patch) => (
        <>
          <SettingsCard
            title="Osnovni podaci"
            description="Vide ih klijenti u porukama i na online formi."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Naziv poslovanja">
                <Input
                  value={value.businessName}
                  onChange={(event) =>
                    patch({ businessName: event.target.value })
                  }
                />
              </Field>
              <Field label="Vrsta">
                <Select
                  value={value.businessType}
                  onValueChange={(businessType) => patch({ businessType })} items={[...BUSINESS_TYPES.map(([id, label]) => ({ value: id, label: <>{label}</> }))]}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {BUSINESS_TYPES.map(([id, label]) => (
                      <SelectItem key={id} value={id}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="E-mail za klijente">
                <Input
                  type="email"
                  value={value.contactEmail}
                  onChange={(event) =>
                    patch({ contactEmail: event.target.value })
                  }
                />
              </Field>
              <Field label="Telefon">
                <Input
                  value={value.contactPhone}
                  onChange={(event) =>
                    patch({ contactPhone: event.target.value })
                  }
                />
              </Field>
              <Field label="Adresa">
                <Input
                  value={value.address}
                  onChange={(event) => patch({ address: event.target.value })}
                />
              </Field>
              <Field label="Valuta">
                <Select
                  value={value.currency}
                  onValueChange={(currency) => patch({ currency })} items={[{ value: "EUR", label: <>EUR (€)</> }, { value: "USD", label: <>USD ($)</> }, { value: "GBP", label: <>GBP (£)</> }, { value: "CHF", label: <>CHF</> }]}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="EUR">EUR (€)</SelectItem>
                    <SelectItem value="USD">USD ($)</SelectItem>
                    <SelectItem value="GBP">GBP (£)</SelectItem>
                    <SelectItem value="CHF">CHF</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            </div>
          </SettingsCard>
          <SettingsCard
            title="Pravni podaci i naplata"
            description="Koriste se samo na računima. Klijenti ih ne vide drugdje."
          >
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Pravni naziv">
                <Input
                  value={value.legalName}
                  onChange={(event) => patch({ legalName: event.target.value })}
                />
              </Field>
              <Field label="OIB">
                <Input
                  inputMode="numeric"
                  maxLength={11}
                  value={value.oib}
                  onChange={(event) =>
                    patch({ oib: event.target.value.replace(/\D/g, "") })
                  }
                />
              </Field>
              <Field label="PDV broj">
                <Input
                  value={value.vatId}
                  onChange={(event) => patch({ vatId: event.target.value })}
                />
              </Field>
              <Field label="Sjedište">
                <Input
                  value={value.registeredAddress}
                  onChange={(event) =>
                    patch({ registeredAddress: event.target.value })
                  }
                />
              </Field>
              <Field label="Adresa za naplatu" className="md:col-span-2">
                <Input
                  value={value.billingAddress}
                  onChange={(event) =>
                    patch({ billingAddress: event.target.value })
                  }
                />
              </Field>
            </div>
          </SettingsCard>
        </>
      )}
    </SettingsForm>
  );
}

function Field({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block">{label}</Label>
      {children}
    </div>
  );
}
