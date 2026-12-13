"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, UploadCloud } from "lucide-react";
import toast from "react-hot-toast";
import { PageHeader } from "~/components/admin/page/PageHeader";
import { SettingsCard } from "~/components/admin/settings/SettingsForm";
import { SettingsSaveBar } from "~/components/admin/settings/SettingsSaveBar";
import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { countChanges } from "~/lib/admin/unsaved-changes";
import {
  BRAND_FONT_FAMILIES,
  BRAND_FONT_LABELS,
  brandIdentitySchema,
  DEFAULT_BRAND_IDENTITY,
  MAX_BRAND_COLORS,
  nextBrandColorId,
  type BrandColor,
  type BrandIdentity,
} from "~/lib/branding/identity";
import { emailFontStack, readableForeground } from "~/lib/email/design";
import { ImageUploadDialog } from "../ui/image-upload-dialog";

/**
 * The first three colours have a defined job in the e-mail templates, so they
 * are named for it; further colours are free.
 */
const COLOR_ROLES = [
  { name: "Glavna boja", use: "Zaglavlje, gumbi i naslovi" },
  { name: "Naglasak", use: "Poveznice i oznake" },
  { name: "Pozadina", use: "Podloga poruka" },
] as const;

export function BrandIdentityForm({
  businessName,
  initialValue,
}: {
  businessName: string;
  initialValue: BrandIdentity;
}) {
  const [value, setValue] = useState(initialValue);
  const [savedValue, setSavedValue] = useState(initialValue);
  const [saving, setSaving] = useState(false);
  const validation = useMemo(
    () => brandIdentitySchema.safeParse(value),
    [value],
  );

  const setColors = (colors: BrandColor[]) => setValue({ ...value, colors });

  const updateColor = (index: number, patch: Partial<BrandColor>) =>
    setColors(
      value.colors.map((color, position) =>
        position === index ? { ...color, ...patch } : color,
      ),
    );

  const moveColor = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= value.colors.length) return;
    const colors = [...value.colors];
    const [moved] = colors.splice(index, 1);
    if (moved) colors.splice(target, 0, moved);
    setColors(colors);
  };

  const save = async () => {
    if (!validation.success) {
      toast.error(validation.error.issues[0]?.message ?? "Provjerite unos.");
      return;
    }
    setSaving(true);
    try {
      const response = await fetch("/api/admin/settings/brand-identity", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });
      const body = (await response.json()) as BrandIdentity & {
        error?: string;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Spremanje brenda nije uspjelo.");
      setValue(body);
      setSavedValue(body);
      toast.success("Brend je spremljen.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        destination="brand"
        description="Logotip, boje i font. Jednom postavljeno, vrijedi za e-mail poruke i online formu."
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <div className="space-y-6">
          <SettingsCard title="Logotip">
            <ImageUploadDialog
              kind="businessLogo"
              targetId={businessName}
              currentUrl={value.logoUrl}
              title="Logotip brenda"
            >
              <button
                type="button"
                className="flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed bg-muted/40 px-4 py-6 text-center text-sm text-muted-foreground hover:bg-muted"
              >
                {value.logoUrl ? (
                  <img
                    src={value.logoUrl}
                    alt="Logotip brenda"
                    className="max-h-20 object-contain"
                  />
                ) : (
                  <>
                    <UploadCloud className="size-6" aria-hidden="true" />
                    <span>
                      Povucite logotip ovdje ili{" "}
                      <span className="font-medium text-foreground underline">
                        odaberite datoteku
                      </span>
                    </span>
                    <span className="text-xs">
                      PNG ili SVG, najbolje vodoravan
                    </span>
                  </>
                )}
              </button>
            </ImageUploadDialog>
          </SettingsCard>
          <SettingsCard
            title="Boje"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={value.colors.length >= MAX_BRAND_COLORS}
                onClick={() =>
                  setColors([
                    ...value.colors,
                    {
                      id: nextBrandColorId(value.colors),
                      label: `Boja ${value.colors.length + 1}`,
                      value: "#FFFFFF",
                    },
                  ])
                }
              >
                <Plus className="size-4" />
                Dodaj boju
              </Button>
            }
          >
            <div className="divide-y">
              {value.colors.map((color, index) => (
                <div
                  key={color.id}
                  className="grid items-center gap-3 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_8rem_auto]"
                >
                  <Input
                    aria-label={`${color.label} birač`}
                    type="color"
                    value={
                      /^#[0-9A-Fa-f]{6}$/.test(color.value)
                        ? color.value
                        : "#000000"
                    }
                    className="h-10 w-12 cursor-pointer p-1"
                    onChange={(event) =>
                      updateColor(index, {
                        value: event.target.value.toUpperCase(),
                      })
                    }
                  />
                  <div className="min-w-0">
                    {COLOR_ROLES[index] ? (
                      <>
                        <p className="text-sm font-medium">
                          {COLOR_ROLES[index].name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {COLOR_ROLES[index].use}
                        </p>
                      </>
                    ) : (
                      <Input
                        aria-label="Naziv boje"
                        value={color.label}
                        maxLength={40}
                        onChange={(event) =>
                          updateColor(index, { label: event.target.value })
                        }
                      />
                    )}
                  </div>
                  <Input
                    aria-label={`${COLOR_ROLES[index]?.name ?? color.label}, HEX`}
                    value={color.value}
                    maxLength={7}
                    spellCheck={false}
                    className="font-mono uppercase"
                    onChange={(event) =>
                      updateColor(index, {
                        value: event.target.value.toUpperCase(),
                      })
                    }
                  />
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Pomakni gore"
                      disabled={index === 0}
                      onClick={() => moveColor(index, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Pomakni dolje"
                      disabled={index === value.colors.length - 1}
                      onClick={() => moveColor(index, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Obriši boju"
                      disabled={value.colors.length <= 1}
                      onClick={() =>
                        setColors(
                          value.colors.filter(
                            (_, position) => position !== index,
                          ),
                        )
                      }
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
            {!validation.success && (
              <p className="text-sm text-destructive">
                {validation.error.issues[0]?.message}
              </p>
            )}
          </SettingsCard>

          <SettingsCard title="Font">
            <div className="space-y-1.5">
              <Label htmlFor="brand-font">Font za naslove i tekst</Label>
              <Select
                value={value.fontFamily}
                onValueChange={(fontFamily: BrandIdentity["fontFamily"]) =>
                  setValue({ ...value, fontFamily })
                } items={[...BRAND_FONT_FAMILIES.map((font) => ({ value: font, label: <>{BRAND_FONT_LABELS[font]}</> }))]}
              >
                <SelectTrigger id="brand-font">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {BRAND_FONT_FAMILIES.map((font) => (
                    <SelectItem key={font} value={font}>
                      {BRAND_FONT_LABELS[font]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </SettingsCard>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <IdentityPreview businessName={businessName} identity={value} />
        </div>
      </div>

      <SettingsSaveBar
        changes={countChanges(savedValue, value)}
        saving={saving}
        error={validation.success ? null : validation.error.issues[0]?.message}
        onSave={() => void save()}
        onReset={() => setValue(savedValue)}
      >
        <Button
          type="button"
          variant="ghost"
          disabled={saving}
          onClick={() => setValue(DEFAULT_BRAND_IDENTITY)}
        >
          Sloth zadano
        </Button>
      </SettingsSaveBar>
    </>
  );
}

function IdentityPreview({
  businessName,
  identity,
}: {
  businessName: string;
  identity: BrandIdentity;
}) {
  const [primary, accent, surface] = identity.colors;
  const headerBackground = primary?.value ?? "#183126";
  const pageBackground = surface?.value ?? "#F3ECDD";

  return (
    <SettingsCard title="Pregled">
      <div
        className="overflow-hidden rounded-xl border"
        style={{
          background: pageBackground,
          fontFamily: emailFontStack(identity.fontFamily),
        }}
      >
        <div className="p-3">
          <div className="overflow-hidden rounded-lg bg-white">
            <div
              className="px-4 py-3 text-[11px] font-semibold uppercase tracking-widest"
              style={{
                background: headerBackground,
                color: readableForeground(headerBackground),
              }}
            >
              {businessName}
            </div>
            <div className="p-4">
              <p
                className="text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: accent?.value ?? "#D86F3D" }}
              >
                Rezervacija potvrđena
              </p>
              <p
                className="mt-1 text-lg font-bold leading-tight"
                style={{ color: headerBackground }}
              >
                Vidimo se u petak!
              </p>
              <span
                className="mt-3 inline-block rounded px-3 py-1.5 text-xs font-semibold"
                style={{
                  background: headerBackground,
                  color: readableForeground(headerBackground),
                }}
              >
                Dodaj u kalendar
              </span>
            </div>
          </div>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Ovako izgleda početak e-mail poruke. Poruke mogu imati vlastite boje u
        E-mail porukama › Izgled.
      </p>
    </SettingsCard>
  );
}
