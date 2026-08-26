import type { z } from "zod";
import type { UseFormReturn } from "react-hook-form";
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { FloatingLabelInput } from "~/components/ui/floating-input";
import { PhoneInput } from "~/components/ui/phone-number-input";
import type { appointmentFormSchema } from "~/lib/form-schemas/appointment-form-schema";
import { useState } from "react";
import { AutosizeTextarea } from "~/components/ui/auto-size-textarea";

export function UserFields({
  form,
}: {
  form: UseFormReturn<z.infer<typeof appointmentFormSchema>>;
}) {
  const [charsCount, setCharsCount] = useState(0);

  const charCount = (value: string) => {
    const count = value.length;
    setCharsCount(count);
    if (count > 160) {
      setCharsCount(160);
      return;
    }
    return count;
  };

  const onTextAreaChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    charCount(value);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold">Vaši podaci</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Podatke koristimo samo za potvrdu i eventualnu promjenu termina.
        </p>
      </div>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem className="relative space-y-0">
            <FloatingLabelInput
              {...field}
              label="Ime *"
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="email"
        render={({ field }) => (
          <FormItem className="relative space-y-0">
            <FloatingLabelInput
              {...field}
              label="Email"
              value={field.value ?? ""}
              onChange={field.onChange}
              onBlur={field.onBlur}
            />
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="phone"
        render={({ field }) => {
          return (
            <FormItem>
              <PhoneInput
                {...field}
                defaultCountry="HR"
                onChange={field.onChange}
              />
              <FormMessage />
              <FormDescription className="mt-[0] text-left">
                Broj mobitela potreban je u slučaju promjene termina ili
                dodatnih informacija i neće se dijeliti s trećim stranama.
              </FormDescription>
            </FormItem>
          );
        }}
      />

      <FormField
        control={form.control}
        name="description"
        render={({ field }) => {
          return (
            <FormItem className="relative">
              <FormLabel>Dodatna pitanja / bilješke</FormLabel>
              <FormControl>
                <AutosizeTextarea
                  {...field}
                  onChange={(e) => {
                    field.onChange(e);
                    onTextAreaChange(e);
                  }}
                  maxLength={160}
                  className="h-24 bg-card"
                />
              </FormControl>
              <div className="absolute bottom-2 right-5 flex items-center gap-1 text-xs text-muted-foreground">
                <span>{charsCount}</span>
                <span>/</span>
                <span>160</span>
              </div>
              <FormMessage />
            </FormItem>
          );
        }}
      />
    </div>
  );
}
