"use client";

import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Switch } from "~/components/ui/switch";

/** What `PUT /api/admin/locations/[id]` and `POST /api/admin/locations` take. */
export type LocationFormValue = {
  name: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  city: string;
  countryCode: string;
  contactEmail: string;
  contactPhone: string;
  timezone: string;
  publicBookingEnabled: boolean;
};

export const EMPTY_LOCATION: LocationFormValue = {
  name: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  city: "",
  countryCode: "HR",
  contactEmail: "",
  contactPhone: "",
  timezone: "Europe/Zagreb",
  publicBookingEnabled: true,
};

const TEXT_FIELDS: Array<{
  key: Exclude<keyof LocationFormValue, "publicBookingEnabled" | "countryCode">;
  label: string;
  type?: string;
}> = [
  { key: "name", label: "Naziv" },
  { key: "contactPhone", label: "Telefon" },
  { key: "addressLine1", label: "Adresa" },
  { key: "addressLine2", label: "Dodatak adresi" },
  { key: "postalCode", label: "Poštanski broj" },
  { key: "city", label: "Grad" },
  { key: "contactEmail", label: "E-mail", type: "email" },
  { key: "timezone", label: "Vremenska zona" },
];

/** The fields of one location, shared by "Nova lokacija" and its own page. */
export function LocationFields({
  value,
  onChange,
}: {
  value: LocationFormValue;
  onChange: (next: Partial<LocationFormValue>) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {TEXT_FIELDS.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={`location-${field.key}`}>{field.label}</Label>
          <Input
            id={`location-${field.key}`}
            type={field.type}
            value={value[field.key]}
            onChange={(event) => onChange({ [field.key]: event.target.value })}
          />
        </div>
      ))}
      <Label className="flex items-center gap-3 font-normal sm:col-span-2">
        <Switch
          checked={value.publicBookingEnabled}
          onCheckedChange={(checked) =>
            onChange({ publicBookingEnabled: checked })
          }
        />
        Online rezervacije uključene
      </Label>
    </div>
  );
}
