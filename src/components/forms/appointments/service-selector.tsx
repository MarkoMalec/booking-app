"use client";

import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import type { appointmentFormSchema } from "~/lib/form-schemas/appointment-form-schema";
import { FormField, FormItem } from "~/components/ui/form";
import VerticalTabs from "~/components/ui/vertical-tabs";
import type {
  PublicBookingCatalogDto,
  PublicBookingCategoryDto,
} from "~/lib/public-booking/contracts";

const ServiceSelector = ({
  serviceCategories,
  handleSelectService,
  selectedServiceIds,
  bookingMode,
  form,
  currency,
}: {
  serviceCategories: PublicBookingCategoryDto[];
  handleSelectService: (serviceId: string) => void;
  selectedServiceIds: string[];
  bookingMode: PublicBookingCatalogDto["business"]["multiServiceBookingMode"];
  form: UseFormReturn<z.infer<typeof appointmentFormSchema>>;
  currency: string;
}) => {
  const formatter = new Intl.NumberFormat("hr-HR", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const allServices = serviceCategories.flatMap((category) => category.services);
  const hasCommonWorker = (ids: string[]) => {
    if (!ids.length) return true;
    const workerSets = ids.map(
      (id) =>
        new Set(
          allServices
            .find((service) => service.id.toString() === id)
            ?.workers.map((worker) => worker.id) ?? [],
        ),
    );
    return [...workerSets[0]!].some((workerId) =>
      workerSets.every((workers) => workers.has(workerId)),
    );
  };
  const tabs = serviceCategories.map((category) => ({
    id: category.id,
    label: category.name,
    content: (
      <FormField
        control={form.control}
        name="serviceIds"
        render={({ field }) => (
          <FormItem>
            <div className="grid grid-cols-1 gap-2">
              {category.services.length === 0 && (
                <div className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Nema dostupnih usluga u ovoj kategoriji.
                </div>
              )}
              {category.services.map((service) => {
                const id = service.id.toString();
                const selected = selectedServiceIds.includes(id);
                const proposed = selected
                  ? selectedServiceIds.filter((value) => value !== id)
                  : [...selectedServiceIds, id];
                const incompatible =
                  !selected &&
                  (selectedServiceIds.length >= 6 ||
                    (bookingMode === "SAME_WORKER" &&
                      proposed.length > 0 &&
                      !hasCommonWorker(proposed)));
                return (
                  <button
                    key={service.id}
                    type="button"
                    disabled={incompatible}
                    className={`w-full rounded-lg border bg-card px-4 py-3 text-left text-card-foreground transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                      selected
                        ? "border-primary bg-primary/5 ring-1 ring-primary/20"
                        : incompatible
                          ? "cursor-not-allowed border-border opacity-45"
                          : "cursor-pointer border-border hover:border-primary/60 hover:bg-primary/[0.03]"
                    }`}
                    onClick={() => {
                      const next =
                        bookingMode === "SINGLE_SERVICE"
                          ? [id]
                          : selected
                            ? field.value.filter((value) => value !== id)
                            : [...field.value, id];
                      field.onChange(next);
                      handleSelectService(id);
                    }}
                  >
                    <h4 className="text-lg font-semibold tracking-normal">
                      {service.name}
                    </h4>
                    <div className="text-sm">
                      <span className="text-muted-foreground">
                        {service.duration} min ·{" "}
                      </span>
                      <span className="font-semibold">
                        {formatter.format(service.price)}
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {service.description}
                    </span>
                    {incompatible && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {selectedServiceIds.length >= 6
                          ? "Najviše šest usluga po rezervaciji."
                          : "Nijedan djelatnik ne izvodi ovu kombinaciju."}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </FormItem>
        )}
      />
    ),
  }));

  if (!tabs.length) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center">
        <h2 className="font-semibold">Nema dostupnih usluga</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Ova lokacija trenutačno nema usluge dostupne za online rezervaciju.
        </p>
      </div>
    );
  }

  return <VerticalTabs tabs={tabs} />;
};

export default ServiceSelector;
