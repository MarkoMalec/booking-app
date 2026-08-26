import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import type {
  PublicBookingServiceDto,
  PublicBookingWorkerDto,
} from "~/lib/public-booking/contracts";
import type { UseFormReturn } from "react-hook-form";
import type { appointmentFormSchema } from "~/lib/form-schemas/appointment-form-schema";
import type { z } from "zod";
import { FormControl, FormField, FormItem, FormMessage } from "~/components/ui/form";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "~/components/ui/tooltip";
import { UsersRound } from "lucide-react";
import { ANY_WORKER_VALUE } from "~/lib/public-booking/contracts";

function optionClass(selected: boolean) {
  return `cursor-pointer rounded-lg border p-3 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 ${
    selected
      ? "border-primary bg-primary/10 ring-1 ring-primary/20"
      : "border-border bg-card"
  }`;
}

const WorkerSelector = ({
  selectedServices,
  workerId,
  handleSelectWorker,
  form,
  showWorkerImages,
}: {
  selectedServices: PublicBookingServiceDto[];
  workerId: string | null;
  handleSelectWorker: (workerId: string) => void;
  form: UseFormReturn<z.infer<typeof appointmentFormSchema>>;
  showWorkerImages: boolean;
}) => {
  const commonWorkers =
    selectedServices.length > 0
      ? selectedServices[0]!.workers.filter((worker) =>
          selectedServices.every((service) =>
            service.workers.some((entry) => entry.id === worker.id),
          ),
        )
      : [];
  const everyServiceHasWorker = selectedServices.every(
    (service) => service.workers.length > 0,
  );

  if (!selectedServices.length) return null;
  return (
    <div>
      <h3 className="mb-1 text-xl font-semibold">Odaberite djelatnika</h3>
      <p className="mb-5 text-sm text-muted-foreground">
        Odaberete li osobu, ona mora moći odraditi sve usluge. Automatski odabir
        može složiti cijeli posjet prema pravilima lokacije.
      </p>
      <FormField
        control={form.control}
        name="workerId"
        render={({ field }) => (
          <FormItem>
            <FormControl>
              <div className="flex flex-wrap gap-3">
                {everyServiceHasWorker && (
                  <button
                    type="button"
                    aria-pressed={workerId === ANY_WORKER_VALUE}
                    onClick={() => {
                      field.onChange(ANY_WORKER_VALUE);
                      handleSelectWorker(ANY_WORKER_VALUE);
                    }}
                    className={`${optionClass(
                      workerId === ANY_WORKER_VALUE,
                    )} w-full sm:w-56`}
                  >
                    <span className="flex items-center gap-3">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <UsersRound className="size-6" />
                      </span>
                      <span>
                        <span className="block text-sm font-semibold">
                          Prvi odgovarajući
                        </span>
                        <span className="mt-1 block text-xs leading-4 text-muted-foreground">
                          Sustav će odabrati najbolji izvediv raspored za sve
                          odabrane usluge.
                        </span>
                      </span>
                    </span>
                  </button>
                )}
                {commonWorkers.map((worker: PublicBookingWorkerDto) => (
                  <button
                    type="button"
                    key={worker.id}
                    onClick={() => {
                      field.onChange(worker.id.toString());
                      handleSelectWorker(worker.id.toString());
                    }}
                    className={optionClass(worker.id.toString() === workerId)}
                  >
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span>
                            <Avatar className="h-20 w-20">
                              {showWorkerImages && (
                                <AvatarImage src={worker.image ?? undefined} />
                              )}
                              <AvatarFallback>
                                {worker.name.slice(0, 2).toUpperCase()}
                              </AvatarFallback>
                            </Avatar>
                            <span className="block text-center text-sm">
                              {worker.name}
                            </span>
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          <small className="block max-w-52 text-center text-xs">
                            {worker.bio}
                          </small>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </button>
                ))}
                {!everyServiceHasWorker && (
                  <div className="w-full rounded-xl border border-dashed p-8 text-center">
                    Neke odabrane usluge nemaju dostupnog djelatnika.
                  </div>
                )}
              </div>
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </div>
  );
};

export default WorkerSelector;
