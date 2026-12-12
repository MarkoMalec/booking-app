import { ArrowRight, Check, MapPin, Phone } from "lucide-react";
import type { PublicBookingLocationDto } from "~/lib/public-booking/contracts";

export function LocationSelector({
  locations,
  selectedSlug,
  isLoading,
  error,
  onSelect,
}: {
  locations: PublicBookingLocationDto[];
  selectedSlug: string;
  isLoading: boolean;
  error: string | null;
  onSelect: (slug: string) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
          Prvi korak
        </p>
        <h2 className="mt-1 text-2xl font-bold">Odaberite lokaciju</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Usluge, djelatnici i slobodni termini prilagodit će se odabranoj
          lokaciji.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {locations.map((location) => {
          const selected = location.slug === selectedSlug;
          return (
            <button
              key={location.slug}
              type="button"
              disabled={isLoading}
              onClick={() => onSelect(location.slug)}
              className={`group relative flex min-h-36 flex-col rounded-xl border bg-card p-5 text-left text-card-foreground transition hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-primary ${
                selected ? "border-primary ring-1 ring-primary/20" : ""
              }`}
            >
              <div className="flex w-full items-start justify-between gap-3">
                <span className="rounded-lg bg-primary/10 p-2 text-primary">
                  <MapPin className="size-5" />
                </span>
                {selected && (
                  <span className="rounded-full bg-primary p-1 text-primary-foreground">
                    <Check className="size-3.5" />
                  </span>
                )}
              </div>
              <span className="mt-4 text-lg font-semibold">
                {location.name}
              </span>
              {[location.address, location.city].some(Boolean) && (
                <span className="mt-1 text-sm text-muted-foreground">
                  {[location.address, location.city].filter(Boolean).join(", ")}
                </span>
              )}
              {location.contactPhone && (
                <span className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Phone className="size-3" /> {location.contactPhone}
                </span>
              )}
              <span className="mt-auto flex items-center gap-1 pt-4 text-sm font-semibold text-primary">
                Odaberi{" "}
                <ArrowRight className="size-4 transition group-hover:translate-x-0.5" />
              </span>
            </button>
          );
        })}
      </div>
      {isLoading && (
        <p className="text-sm text-muted-foreground">Učitavanje lokacije…</p>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
