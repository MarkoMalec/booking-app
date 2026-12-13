import { addDays, format } from "date-fns";
import { hr } from "date-fns/locale";
import { CalendarDays } from "lucide-react";
import type { UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { Calendar } from "~/components/ui/calendar";
import { cn } from "~/lib/utils";
import { FormField, FormItem } from "~/components/ui/form";
import type { appointmentFormSchema } from "~/lib/form-schemas/appointment-form-schema";

const NAV_BUTTON =
  "inline-flex size-10 items-center justify-center rounded-xl border-0 bg-card p-0 text-foreground opacity-100 shadow-xs ring-1 ring-black/5 hover:bg-primary/10 hover:text-foreground [&>svg]:mx-auto [&>svg]:size-5";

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
            className="w-full bg-transparent p-0"
            classNames={{
              root: "w-full",
              months: "relative w-full",
              month: "w-full space-y-4",
              nav: "absolute inset-x-0 top-0 flex h-11 items-center justify-between sm:h-12",
              button_previous: NAV_BUTTON,
              button_next: NAV_BUTTON,
              month_caption:
                "relative flex h-11 items-center justify-center px-12 sm:h-12",
              caption_label:
                "text-lg font-medium capitalize tracking-tight sm:text-xl",
              month_grid: "w-full border-collapse",
              weekdays: "flex w-full overflow-hidden rounded-xl bg-card shadow-xs",
              weekday:
                "flex-1 py-2.5 text-center text-[11px] font-medium uppercase tracking-[0.12em] text-muted-foreground sm:py-3 sm:text-xs",
              weeks: "block pt-2",
              week: "flex w-full",
              day: "group/day relative flex-1 py-0.5 text-center",
              // v10 puts selected/today/disabled on the cell; the round button
              // reads them from the cell's data attributes instead.
              day_button: cn(
                "mx-auto size-10 min-w-0 rounded-xl bg-transparent p-0 text-sm font-normal leading-none text-foreground shadow-none transition hover:bg-card hover:text-foreground hover:shadow-xs focus-visible:ring-2 focus-visible:ring-primary sm:size-11",
                "data-[selected-single=true]:bg-primary data-[selected-single=true]:font-medium data-[selected-single=true]:text-primary-foreground data-[selected-single=true]:shadow-xs data-[selected-single=true]:hover:bg-primary data-[selected-single=true]:hover:text-primary-foreground",
                // Today is outlined only (as it has always rendered), so the
                // filled selected day is the one that stands out.
                "group-data-today/day:ring-1 group-data-today/day:ring-inset group-data-today/day:ring-primary/30",
                "disabled:bg-transparent disabled:text-muted-foreground disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:shadow-none",
              ),
              selected: "",
              today: "",
              outside: "text-muted-foreground opacity-30",
              disabled: "",
              hidden: "invisible",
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
            startMonth={new Date()}
            endMonth={addDays(new Date(), bookingHorizonDays)}
            disabled={
              !workerId || [
                { before: new Date() },
                { after: addDays(new Date(), bookingHorizonDays) },
              ]
            }
          />
        </div>
      </FormItem>
    )}
  />
);

export default DateSelector;
