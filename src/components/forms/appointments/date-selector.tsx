import { addDays, format } from "date-fns";
import { hr } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { Calendar } from "~/components/ui/calendar";
import { FormField, FormItem } from "~/components/ui/form";
import type { appointmentFormSchema } from "~/lib/form-schemas/appointment-form-schema";

function titleCase(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const DateSelector = ({
  selectedDate,
  handleSelectDate,
  workerId,
  form,
  bookingHorizonDays = 14,
}: {
  selectedDate: Date | undefined;
  handleSelectDate: (date: Date | undefined) => void;
  workerId: string | null;
  form: UseFormReturn<z.infer<typeof appointmentFormSchema>>;
  bookingHorizonDays?: number;
}) => (
  <FormField
    control={form.control}
    name="date"
    render={({ field }) => (
      <FormItem className="space-y-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 rounded-full bg-primary/10 p-2 text-primary">
            <CalendarDays className="size-4" />
          </span>
          <div>
            <h2 className="text-xl font-medium tracking-tight">
              Odaberite datum
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Nakon datuma prikazat ćemo dostupna vremena.
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-muted/30 p-3 sm:p-5">
          <Calendar
            showOutsideDays={false}
            className="w-full p-0"
            classNames={{
              months: "w-full",
              month: "w-full space-y-4",
              caption:
                "relative flex h-11 items-center justify-center px-12 sm:h-12",
              caption_label:
                "text-lg font-medium capitalize tracking-tight sm:text-xl",
              nav: "flex items-center justify-center",
              nav_button:
                "inline-flex !h-10 !w-10 items-center justify-center rounded-xl !border-0 bg-card !p-0 text-foreground opacity-100 shadow-sm ring-1 ring-black/5 hover:bg-primary/10 hover:text-foreground [&>svg]:mx-auto [&>svg]:!size-5",
              nav_button_previous: "absolute left-0 top-1/2 -translate-y-1/2",
              nav_button_next: "absolute right-0 top-1/2 -translate-y-1/2",
              table: "w-full border-collapse",
              head: "block overflow-hidden rounded-xl bg-card shadow-sm",
              head_row: "flex w-full",
              head_cell:
                "flex-1 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:py-3 sm:text-xs",
              tbody: "block pt-2",
              row: "flex w-full",
              cell: "relative flex-1 py-0.5 text-center",
              day: "mx-auto h-10 w-10 rounded-xl bg-transparent p-0 text-sm font-normal text-foreground shadow-none transition hover:bg-card hover:text-foreground hover:shadow-sm focus-visible:ring-2 focus-visible:ring-primary sm:h-11 sm:w-11",
              day_selected:
                "bg-primary font-medium text-primary-foreground shadow-sm hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
              day_today:
                "bg-card font-medium text-foreground shadow-sm ring-1 ring-inset ring-primary/30",
              day_outside: "text-muted-foreground opacity-30",
              day_disabled:
                "bg-transparent text-muted-foreground opacity-30 hover:bg-transparent",
              day_hidden: "invisible",
            }}
            formatters={{
              formatCaption: (date) =>
                titleCase(format(date, "LLLL yyyy", { locale: hr })),
              formatWeekdayName: (date) =>
                titleCase(format(date, "EEE", { locale: hr }).replace(".", "")),
            }}
            mode="single"
            selected={selectedDate}
            onSelect={(value) => {
              field.onChange(value);
              handleSelectDate(value);
            }}
            fromDate={new Date()}
            disabled={!workerId}
            toDate={addDays(new Date(), bookingHorizonDays)}
          />
        </div>
      </FormItem>
    )}
  />
);

export default DateSelector;
