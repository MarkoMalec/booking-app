"use client";

import { useState } from "react";
import { Building2, LoaderCircle, Mail, MapPin, Phone } from "lucide-react";
import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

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
  const [value, setValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  const save = async () => {
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/business-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(value),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje nije uspjelo.");
      toast.success("Podaci o poslovanju su spremljeni.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader>
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-primary/10 p-2 text-primary">
            <Building2 className="size-5" />
          </div>
          <div>
            <CardTitle>Identitet poslovanja</CardTitle>
            <CardDescription className="mt-1">
              Podaci koji opisuju salon, barbershop ili drugi tip poslovanja.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Naziv poslovanja">
            <Input
              value={value.businessName}
              onChange={(event) =>
                setValue({ ...value, businessName: event.target.value })
              }
            />
          </Field>
          <Field label="Vrsta poslovanja">
            <Select
              value={value.businessType}
              onValueChange={(businessType) =>
                setValue({ ...value, businessType })
              }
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
          <Field label="Kontakt e-mail" icon={<Mail className="size-4" />}>
            <Input
              type="email"
              value={value.contactEmail}
              onChange={(event) =>
                setValue({ ...value, contactEmail: event.target.value })
              }
            />
          </Field>
          <Field label="Kontakt telefon" icon={<Phone className="size-4" />}>
            <Input
              value={value.contactPhone}
              onChange={(event) =>
                setValue({ ...value, contactPhone: event.target.value })
              }
            />
          </Field>
          <Field
            label="Adresa"
            icon={<MapPin className="size-4" />}
            className="md:col-span-2"
          >
            <Input
              value={value.address}
              onChange={(event) =>
                setValue({ ...value, address: event.target.value })
              }
            />
          </Field>
          <Field label="Valuta">
            <Select
              value={value.currency}
              onValueChange={(currency) => setValue({ ...value, currency })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="EUR">EUR — Euro</SelectItem>
                <SelectItem value="USD">USD — US Dollar</SelectItem>
                <SelectItem value="GBP">GBP — British Pound</SelectItem>
                <SelectItem value="CHF">CHF — Swiss Franc</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>
        <div className="border-t pt-6">
          <h3 className="font-semibold">Pravni i podaci za naplatu</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Pripadaju poslovanju kao pravnom subjektu i vrijede za sve lokacije.
          </p>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <Field label="Pravni naziv" className="md:col-span-2">
              <Input
                value={value.legalName}
                onChange={(event) =>
                  setValue({ ...value, legalName: event.target.value })
                }
              />
            </Field>
            <Field label="OIB">
              <Input
                inputMode="numeric"
                maxLength={11}
                value={value.oib}
                onChange={(event) =>
                  setValue({
                    ...value,
                    oib: event.target.value.replace(/\D/g, ""),
                  })
                }
              />
            </Field>
            <Field label="PDV / VAT ID">
              <Input
                value={value.vatId}
                onChange={(event) =>
                  setValue({ ...value, vatId: event.target.value })
                }
              />
            </Field>
            <Field label="Registrirana adresa" className="md:col-span-2">
              <Input
                value={value.registeredAddress}
                onChange={(event) =>
                  setValue({ ...value, registeredAddress: event.target.value })
                }
              />
            </Field>
            <Field label="Adresa za naplatu" className="md:col-span-2">
              <Input
                value={value.billingAddress}
                onChange={(event) =>
                  setValue({ ...value, billingAddress: event.target.value })
                }
              />
            </Field>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={save} disabled={saving}>
            {saving && <LoaderCircle className="animate-spin" />}Spremi podatke
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function Field({
  label,
  icon,
  className,
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-2 flex items-center gap-2">
        {icon}
        {label}
      </Label>
      {children}
    </div>
  );
}
