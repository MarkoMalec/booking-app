"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  LoaderCircle,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
} from "lucide-react";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import {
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
 * The first three colours have a defined job in the e-mail templates, so their
 * order is meaningful and editable.
 */
const COLOR_ROLES = ["Zaglavlje i gumbi", "Naglasak", "Podloga"] as const;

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
  const hasChanges = JSON.stringify(value) !== JSON.stringify(savedValue);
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
        throw new Error(body.error ?? "Spremanje identiteta nije uspjelo.");
      setValue(body);
      setSavedValue(body);
      toast.success("Identitet brenda je spremljen.");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Spremanje nije uspjelo.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7 pb-24">
      <div>
        <p className="text-sm font-medium text-primary">Postavke poslovanja</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">
          Identitet
        </h1>
        <p className="mt-2 max-w-3xl text-muted-foreground">
          Boje, tipografija i logotip vašeg brenda. Zasad se koriste u e-mail
          predlošcima — nove poruke automatski preuzimaju ove vrijednosti dok ih
          u uređivaču predložaka ne promijenite.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.7fr)]">
        <div className="space-y-5">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="text-lg">Boje brenda</CardTitle>
                <p className="mt-1 text-sm text-muted-foreground">
                  Redoslijed određuje ulogu prve tri boje.
                </p>
              </div>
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
                <Plus className="mr-2 size-4" />
                Dodaj boju
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              {value.colors.map((color, index) => (
                <div
                  key={color.id}
                  className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[auto_minmax(0,1fr)_140px_auto] sm:items-end"
                >
                  <div className="space-y-1.5">
                    <Label className="text-xs">Boja</Label>
                    <Input
                      aria-label={`${color.label} birač`}
                      type="color"
                      value={
                        /^#[0-9A-Fa-f]{6}$/.test(color.value)
                          ? color.value
                          : "#000000"
                      }
                      className="h-10 w-14 cursor-pointer p-1"
                      onChange={(event) =>
                        updateColor(index, {
                          value: event.target.value.toUpperCase(),
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2 text-xs">
                      Naziv
                      {COLOR_ROLES[index] ? (
                        <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                          {COLOR_ROLES[index]}
                        </span>
                      ) : null}
                    </Label>
                    <Input
                      value={color.label}
                      maxLength={40}
                      onChange={(event) =>
                        updateColor(index, { label: event.target.value })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">HEX</Label>
                    <Input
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
                  </div>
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
              {!validation.success && (
                <p className="text-sm text-destructive">
                  {validation.error.issues[0]?.message}
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Tipografija i logotip</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Font brenda</Label>
                <Select
                  value={value.fontFamily}
                  onValueChange={(fontFamily: BrandIdentity["fontFamily"]) =>
                    setValue({ ...value, fontFamily })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="POPPINS">Poppins</SelectItem>
                    <SelectItem value="SYSTEM">Sistemski font</SelectItem>
                    <SelectItem value="SERIF">Elegantni serif</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="brand-logo">Logotip</Label>
                {/* <Input
                  id="brand-logo"
                  value={value.logoUrl}
                  placeholder="https://…/logo.png"
                  spellCheck={false}
                  onChange={(event) =>
                    setValue({ ...value, logoUrl: event.target.value.trim() })
                  }
                /> */}
                <ImageUploadDialog
                  kind="businessLogo"
                  targetId={businessName}
                  currentUrl={value.logoUrl}
                  title="Logotip brenda"
                >
                  <div className="flex size-32 items-center justify-center overflow-hidden rounded-md bg-muted cursor-pointer">
                    {value.logoUrl ? (
                      <img
                        src={value.logoUrl ?? undefined}
                        alt="Logotip brenda"
                        className="border object-contain"
                      />
                    ) : (
                      <UploadCloud size={34} className="text-primary" />
                    )}
                  </div>
                </ImageUploadDialog>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:sticky lg:top-6 lg:self-start">
          <IdentityPreview businessName={businessName} identity={value} />
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 p-3 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => setValue(DEFAULT_BRAND_IDENTITY)}
          >
            <RotateCcw className="mr-2 size-4" />
            Sloth zadano
          </Button>
          <Button
            type="button"
            disabled={!hasChanges || saving || !validation.success}
            onClick={() => void save()}
          >
            {saving ? (
              <LoaderCircle className="mr-2 size-4 animate-spin" />
            ) : hasChanges ? (
              <Save className="mr-2 size-4" />
            ) : (
              <Check className="mr-2 size-4" />
            )}
            {hasChanges ? "Spremi identitet" : "Spremljeno"}
          </Button>
        </div>
      </div>
    </div>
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
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Pregled</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {identity.colors.map((color) => (
            <div key={color.id} className="rounded-lg border p-2">
              <div
                className="h-10 w-full rounded"
                style={{ background: color.value }}
              />
              <p className="mt-2 truncate text-xs font-medium">{color.label}</p>
              <p className="font-mono text-[10px] uppercase text-muted-foreground">
                {color.value}
              </p>
            </div>
          ))}
        </div>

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
          Ovako izgleda početak e-mail poruke s trenutačnim identitetom.
        </p>
      </CardContent>
    </Card>
  );
}
