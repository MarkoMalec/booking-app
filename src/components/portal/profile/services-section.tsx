"use client";

import { useMemo, useState } from "react";
import { Check, Clock, Search, SearchX, Trash2 } from "lucide-react";
import { cn } from "~/lib/utils";
import { formatPortalDuration, formatPortalPrice } from "~/lib/portal/types";
import type { PublicBookingCategoryDto } from "~/lib/public-booking/contracts";
import { ClampedText } from "./clamped-text";
import { useProfileBooking } from "./booking-context";

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLocaleLowerCase("hr");
}

export function ServicesSection({
  categories,
  currency,
}: {
  categories: PublicBookingCategoryDto[];
  currency: string;
}) {
  const { serviceIds, handleSelectService, sheetOpen, openBooking } = useProfileBooking();
  const [active, setActive] = useState<string>("all");
  const [query, setQuery] = useState("");

  const populated = useMemo(
    () => categories.filter((category) => category.services.length > 0),
    [categories],
  );

  const visible = useMemo(() => {
    const needle = fold(query.trim());
    return populated
      .filter((category) => active === "all" || category.id === active)
      .map((category) => ({
        ...category,
        services: needle
          ? category.services.filter((service) =>
              fold(`${service.name} ${service.description ?? ""}`).includes(needle),
            )
          : category.services,
      }))
      .filter((category) => category.services.length > 0);
  }, [populated, active, query]);

  if (populated.length === 0) {
    return (
      <p className="rounded-3xl bg-white/60 p-6 text-sm text-sloth-ink/60 ring-1 ring-sloth-ink/5">
        Usluge još nisu objavljene.
      </p>
    );
  }

  return (
    <div>
      <div className="sticky top-16 z-30 -mx-4 border-b border-sloth-ink/[0.06] bg-sloth-cream/95 px-4 py-3 backdrop-blur-md sm:top-20 sm:mx-0 sm:before:absolute sm:before:-inset-x-4 sm:before:bottom-full sm:before:h-4 sm:before:bg-sloth-cream sm:rounded-[1.75rem] sm:border sm:px-3 sm:shadow-portal">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative lg:w-64 lg:shrink-0">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sloth-ink/40"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Pretraži usluge"
              aria-label="Pretraži usluge"
              className="h-10 w-full rounded-full bg-white pl-10 pr-4 text-sm text-sloth-ink ring-1 ring-sloth-ink/10 placeholder:text-sloth-ink/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
            />
          </div>
          {populated.length > 1 && (
            <div
              role="tablist"
              aria-label="Kategorije usluga"
              className="portal-scroller -mx-4 flex min-w-0 flex-1 gap-2 overflow-x-auto px-4 lg:mx-0 lg:px-0"
            >
              {[{ id: "all", name: "Sve" }, ...populated].map((category) => {
                const selected = active === category.id;
                return (
                  <button
                    key={category.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => setActive(category.id)}
                    className={cn(
                      "shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay",
                      selected
                        ? "bg-sloth-ink text-sloth-cream"
                        : "bg-white text-sloth-ink/70 ring-1 ring-sloth-ink/10 hover:text-sloth-ink",
                    )}
                  >
                    {category.name}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="mt-6 flex flex-col items-center gap-2 rounded-3xl bg-white/60 px-6 py-12 text-center ring-1 ring-sloth-ink/5">
          <SearchX className="h-6 w-6 text-sloth-ink/35" aria-hidden="true" />
          <p className="text-sm font-medium text-sloth-ink">Nema usluga za taj upit</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setActive("all");
            }}
            className="rounded text-sm font-semibold text-sloth-clay hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay"
          >
            Očisti pretragu
          </button>
        </div>
      ) : (
        <div className="mt-6 space-y-8">
          {visible.map((category) => (
            <div key={category.id}>
              <h3 className="flex items-baseline gap-2 text-lg font-semibold tracking-[-0.03em] text-sloth-ink">
                {category.name}
                <span className="text-xs font-medium text-sloth-ink/40">
                  {category.services.length}
                </span>
              </h3>
              <ul className="mt-3 divide-y divide-sloth-ink/[0.07] overflow-hidden rounded-[1.75rem] bg-[#fffdf8] shadow-portal ring-1 ring-sloth-ink/5">
                {category.services.map((service) => {
                  const selected = serviceIds.includes(String(service.id));
                  return (
                  <li
                    key={service.id}
                    className="flex flex-col gap-3 p-4 transition-colors hover:bg-white sm:flex-row sm:items-center sm:gap-5 sm:p-5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold tracking-[-0.02em] text-sloth-ink">
                        {service.name}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-sloth-ink/50">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {formatPortalDuration(service.duration)}
                      </p>
                      {service.description && (
                        <ClampedText
                          text={service.description}
                          className="mt-2 text-sm leading-relaxed text-sloth-ink/60"
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:shrink-0 sm:justify-end">
                      <span className="text-base font-semibold tracking-[-0.02em] text-sloth-ink">
                        {formatPortalPrice(service.price, currency)}
                      </span>
                      <button
                        type="button"
                        onClick={(event) => {
                          handleSelectService(String(service.id));
                          if (!sheetOpen) openBooking(event.currentTarget);
                        }}
                        aria-pressed={selected}
                        aria-label={`${selected ? "Ukloni" : "Odaberi"} uslugu ${service.name}`}
                        className={cn(
                          "service-pick grid h-11 grid-cols-1 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-semibold text-sloth-cream transition-[width,background-color] duration-300 ease-out hover:bg-sloth-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sloth-clay focus-visible:ring-offset-2 motion-reduce:transition-none [&>*]:col-start-1 [&>*]:row-start-1",
                          selected ? "w-11 bg-sloth-moss" : "w-[6.25rem] bg-sloth-ink",
                        )}
                      >
                        <span className="service-pick__label whitespace-nowrap">Odaberi</span>
                        <Check className="service-pick__check h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                        <Trash2 className="service-pick__trash h-[18px] w-[18px]" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
