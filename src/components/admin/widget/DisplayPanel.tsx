"use client";

import { useId } from "react";
import {
  AppWindow,
  MousePointerClick,
  PanelRight,
  Maximize2,
  RectangleHorizontal,
  SquareDashedMousePointer,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import { Input } from "~/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "~/components/ui/input-group";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { Switch } from "~/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group";
import {
  inheritedWidgetPoint,
  WIDGET_BREAKPOINT_ORDER,
  WIDGET_BREAKPOINTS,
  WIDGET_OFFSET_LIMITS,
  type WidgetBreakpoint,
  type WidgetConfig,
  type WidgetPoint,
  type WidgetPosition,
} from "~/lib/public-booking/widgetConfig";
import { cn } from "~/lib/utils";

type WidgetLocation = { id: string; name: string; slug: string };

const MODES: Array<{
  value: WidgetConfig["mode"];
  title: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: "floating",
    title: "Plutajući gumb",
    description: "Gumb u kutu svake stranice.",
    icon: MousePointerClick,
  },
  {
    value: "embed",
    title: "Ugrađena forma",
    description: "Forma tamo gdje zalijepite kod.",
    icon: RectangleHorizontal,
  },
  {
    value: "custom",
    title: "Vaš gumb",
    description: "Otvara se klikom na postojeći gumb.",
    icon: SquareDashedMousePointer,
  },
];

const OPENINGS: Array<{
  value: WidgetConfig["opening"];
  title: string;
  icon: LucideIcon;
}> = [
  { value: "fullscreen", title: "Cijeli zaslon", icon: Maximize2 },
  { value: "modal", title: "Prozor", icon: AppWindow },
  { value: "side-panel", title: "Bočni panel", icon: PanelRight },
];

const BREAKPOINT_LABELS: Record<WidgetBreakpoint, string> = {
  small: "Manja računala",
  tablet: "Tablet",
  mobile: "Mobitel",
};

const SIDE_LABELS = { left: "lijevo", right: "desno" } as const;

/** The second half of the page's form: how the widget shows on the website. */
export function DisplayPanel({
  value,
  onChange,
  locations,
  primaryColor,
}: {
  value: WidgetConfig;
  onChange: (value: WidgetConfig) => void;
  locations: WidgetLocation[];
  /** The form's main colour, which the button follows by default. */
  primaryColor: string;
}) {
  const set = (patch: Partial<WidgetConfig>) =>
    onChange({ ...value, ...patch });

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Način prikaza</CardTitle>
          <CardDescription>
            Kako posjetitelji otvaraju rezervaciju na vašoj stranici.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <OptionCards
            label="Način prikaza"
            value={value.mode}
            options={MODES}
            onChange={(mode) => set({ mode })}
          />
          {value.mode === "custom" && (
            <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
              Na svom gumbu postavite poveznicu na{" "}
              <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs text-foreground">
                #emm-booking
              </code>
              . Upute su u kartici Instalacija.
            </p>
          )}

          <div className="flex items-start justify-between gap-4 border-t pt-5">
            <div>
              <Label htmlFor="widget-lock-location">Samo jedna lokacija</Label>
              <p className="mt-1 text-sm text-muted-foreground">
                Isključeno: posjetitelj bira lokaciju kada ih ima više.
              </p>
            </div>
            <Switch
              id="widget-lock-location"
              checked={value.locationSlug !== null}
              disabled={locations.length === 0}
              onCheckedChange={(checked) =>
                set({
                  locationSlug: checked ? (locations[0]?.slug ?? null) : null,
                })
              }
            />
          </div>
          {value.locationSlug !== null && (
            <Select
              value={value.locationSlug}
              onValueChange={(locationSlug: string) => set({ locationSlug })}
              items={locations.map((location) => ({
                value: location.slug,
                label: <>{location.name}</>,
              }))}
            >
              <SelectTrigger aria-label="Lokacija">
                <SelectValue placeholder="Odaberite lokaciju" />
              </SelectTrigger>
              <SelectContent>
                {locations.map((location) => (
                  <SelectItem key={location.id} value={location.slug}>
                    {location.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </CardContent>
      </Card>

      {value.mode === "floating" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Gumb</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="widget-button-text">Tekst</Label>
              <Input
                id="widget-button-text"
                value={value.buttonText}
                maxLength={80}
                onChange={(event) => set({ buttonText: event.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Izgled</Label>
              <ToggleGroup
                variant="segmented"
                value={[value.buttonStyle]}
                onValueChange={([next]) =>
                  next &&
                  set({ buttonStyle: next as WidgetConfig["buttonStyle"] })
                }
                aria-label="Izgled gumba"
              >
                <ToggleGroupItem value="icon-text">
                  Ikona i tekst
                </ToggleGroupItem>
                <ToggleGroupItem value="icon">Samo ikona</ToggleGroupItem>
                <ToggleGroupItem value="text">Samo tekst</ToggleGroupItem>
              </ToggleGroup>
            </div>
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor="widget-follow-color">Glavna boja forme</Label>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Gumb prati boju iz kartice Izgled forme.
                  </p>
                </div>
                <Switch
                  id="widget-follow-color"
                  checked={value.buttonColor === null}
                  onCheckedChange={(checked) =>
                    set({ buttonColor: checked ? null : primaryColor })
                  }
                />
              </div>
              {value.buttonColor !== null && (
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={
                      /^#[0-9A-F]{6}$/i.test(value.buttonColor)
                        ? value.buttonColor
                        : primaryColor
                    }
                    onChange={(event) =>
                      set({ buttonColor: event.target.value.toUpperCase() })
                    }
                    className="h-11 w-14 shrink-0 cursor-pointer p-1"
                    aria-label="Odaberi boju gumba"
                  />
                  <Input
                    aria-label="Boja gumba (HEX)"
                    value={value.buttonColor}
                    maxLength={7}
                    spellCheck={false}
                    className="font-mono uppercase"
                    onChange={(event) => {
                      const next = event.target.value.toUpperCase();
                      if (/^#[0-9A-F]{0,6}$/.test(next))
                        set({ buttonColor: next });
                    }}
                    onBlur={() => {
                      if (!/^#[0-9A-F]{6}$/.test(value.buttonColor ?? ""))
                        set({ buttonColor: primaryColor });
                    }}
                  />
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {value.mode === "floating" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pozicija</CardTitle>
            <CardDescription>
              Udaljenost gumba od ruba zaslona. Za manje zaslone možete
              postaviti drugačiju; bez nje vrijedi ona za veći zaslon.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PositionFields
              value={value.position}
              onChange={(position) => set({ position })}
            />
          </CardContent>
        </Card>
      )}

      {value.mode !== "embed" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Otvaranje</CardTitle>
            <CardDescription>
              Na mobitelu se forma uvijek otvara preko cijelog zaslona.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <OptionCards
              label="Otvaranje"
              value={value.opening}
              options={OPENINGS}
              onChange={(opening) => set({ opening })}
            />
          </CardContent>
        </Card>
      )}

      {value.mode === "embed" && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Veličina</CardTitle>
            <CardDescription>
              Na mobitelu forma koristi cijeli zaslon, a na računalu raste s
              sadržajem.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Najveća širina</Label>
              <Select
                value={String(value.maxWidth)}
                onValueChange={(next: string) =>
                  set({ maxWidth: Number(next) })
                }
                items={[
                  { value: "760", label: <>Uska — 760 px</> },
                  { value: "980", label: <>Srednja — 980 px</> },
                  { value: "1220", label: <>Široka — 1220 px</> },
                ]}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="760">Uska — 760 px</SelectItem>
                  <SelectItem value="980">Srednja — 980 px</SelectItem>
                  <SelectItem value="1220">Široka — 1220 px</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Početna visina</Label>
              <Select
                value={String(value.height)}
                onValueChange={(next: string) => set({ height: Number(next) })}
                items={[
                  { value: "620", label: <>Kompaktna — 620 px</> },
                  { value: "720", label: <>Preporučena — 720 px</> },
                  { value: "900", label: <>Visoka — 900 px</> },
                ]}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="620">Kompaktna — 620 px</SelectItem>
                  <SelectItem value="720">Preporučena — 720 px</SelectItem>
                  <SelectItem value="900">Visoka — 900 px</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function OptionCards<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{
    value: T;
    title: string;
    description?: string;
    icon: LucideIcon;
  }>;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid gap-2 sm:grid-cols-3"
    >
      {options.map((option) => {
        const Icon = option.icon;
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              "flex min-h-11 items-start gap-3 rounded-xl border p-3 text-left transition-[transform,background-color,border-color] duration-150 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none active:scale-[0.97] motion-reduce:transition-none sm:flex-col sm:gap-2",
              selected
                ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                : "hover:bg-muted/60",
            )}
          >
            <Icon
              className={cn(
                "mt-0.5 size-5 shrink-0 sm:mt-0",
                selected ? "text-primary" : "text-muted-foreground",
              )}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{option.title}</span>
              {option.description && (
                <span className="mt-0.5 block text-sm text-muted-foreground">
                  {option.description}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function clampOffset(raw: string) {
  const number = Math.round(Number(raw));
  return Number.isFinite(number)
    ? Math.min(
        WIDGET_OFFSET_LIMITS.max,
        Math.max(WIDGET_OFFSET_LIMITS.min, number),
      )
    : 0;
}

function PointInputs({
  point,
  onChange,
}: {
  point: WidgetPoint;
  onChange: (point: WidgetPoint) => void;
}) {
  const id = useId();
  return (
    <div className="grid grid-cols-2 gap-3">
      <ToggleGroup
        variant="segmented"
        value={[point.side]}
        onValueChange={([next]) =>
          (next === "left" || next === "right") &&
          onChange({ ...point, side: next })
        }
        aria-label="Strana zaslona"
        className="col-span-2"
      >
        <ToggleGroupItem value="left">Lijevo</ToggleGroupItem>
        <ToggleGroupItem value="right">Desno</ToggleGroupItem>
      </ToggleGroup>
      {(["x", "y"] as const).map((axis) => (
        <div key={axis} className="space-y-1.5">
          <Label
            htmlFor={`${id}-${axis}`}
            className="font-normal text-muted-foreground"
          >
            {axis === "y"
              ? "Od dna"
              : point.side === "left"
                ? "Od lijevog ruba"
                : "Od desnog ruba"}
          </Label>
          <InputGroup>
            <InputGroupInput
              id={`${id}-${axis}`}
              type="number"
              inputMode="numeric"
              min={WIDGET_OFFSET_LIMITS.min}
              max={WIDGET_OFFSET_LIMITS.max}
              value={point[axis]}
              onChange={(event) =>
                onChange({ ...point, [axis]: clampOffset(event.target.value) })
              }
            />
            <InputGroupAddon align="inline-end">
              <InputGroupText>px</InputGroupText>
            </InputGroupAddon>
          </InputGroup>
        </div>
      ))}
    </div>
  );
}

/** SmartSite's position editor: a base position and per-screen overrides. */
function PositionFields({
  value,
  onChange,
}: {
  value: WidgetPosition;
  onChange: (value: WidgetPosition) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-sm font-medium">Računalo</p>
        <PointInputs
          point={value}
          onChange={(point) => onChange({ ...value, ...point })}
        />
      </div>
      <div className="space-y-3">
        {WIDGET_BREAKPOINT_ORDER.map((breakpoint) => {
          const override = value[breakpoint];
          const inherited = inheritedWidgetPoint(value, breakpoint);
          return (
            <div key={breakpoint} className="space-y-3 rounded-xl border p-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <Label htmlFor={`${id}-${breakpoint}`}>
                    {BREAKPOINT_LABELS[breakpoint]}
                  </Label>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {override
                      ? `Do ${WIDGET_BREAKPOINTS[breakpoint]} px širine`
                      : `Do ${WIDGET_BREAKPOINTS[breakpoint]} px: kao veći zaslon (${SIDE_LABELS[inherited.side]}, ${inherited.x} / ${inherited.y} px)`}
                  </p>
                </div>
                <Switch
                  id={`${id}-${breakpoint}`}
                  checked={!!override}
                  onCheckedChange={(checked) =>
                    onChange({
                      ...value,
                      [breakpoint]: checked ? inherited : null,
                    })
                  }
                />
              </div>
              {override && (
                <PointInputs
                  point={override}
                  onChange={(point) =>
                    onChange({ ...value, [breakpoint]: point })
                  }
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
