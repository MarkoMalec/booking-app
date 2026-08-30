"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Building2, Loader2, MapPin } from "lucide-react";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { FormError } from "~/components/auth/FormError";
import {
  BUSINESS_TYPES,
  onboardingSchema,
  type OnboardingValues,
} from "~/lib/onboarding/contracts";
import { createWorkspace } from "~/app/actions/onboarding/createWorkspace";

const STEPS = [
  {
    title: "Vaše poslovanje",
    subtitle: "Osnovni podaci koje klijenti vide na rezervacijama.",
    icon: Building2,
    fields: ["businessName", "businessType", "contactPhone"],
  },
  {
    title: "Prva lokacija",
    subtitle: "Svako poslovanje ima barem jednu lokaciju. Kasnije ih možete dodati još.",
    icon: MapPin,
    fields: ["locationName", "addressLine1", "postalCode", "city", "locationPhone"],
  },
] as const;

export function OnboardingWizard({ ownerName }: { ownerName: string }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | undefined>();
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm<OnboardingValues>({
    mode: "onTouched",
    defaultValues: {
      businessName: "",
      businessType: "NAIL_SALON",
      contactPhone: "",
      currency: "EUR",
      timezone: "Europe/Zagreb",
      locationName: "",
      addressLine1: "",
      postalCode: "",
      city: "",
      countryCode: "HR",
      locationPhone: "",
    },
    resolver: zodResolver(onboardingSchema),
  });

  const current = STEPS[step]!;
  const isLastStep = step === STEPS.length - 1;

  const goNext = async () => {
    setError(undefined);
    const valid = await form.trigger(
      current.fields as unknown as (keyof OnboardingValues)[],
    );
    if (!valid) return;
    // The location usually carries the business name; prefill it once.
    if (step === 0 && !form.getValues("locationName")?.trim()) {
      form.setValue("locationName", form.getValues("businessName"));
    }
    setStep((value) => Math.min(value + 1, STEPS.length - 1));
  };

  const onSubmit = (values: OnboardingValues) => {
    startTransition(() => {
      setError(undefined);
      createWorkspace(values)
        .then((result) => {
          if ("success" in result) {
            router.push(result.redirectTo);
            router.refresh();
            return;
          }
          setError(result.error);
          Object.entries(result.fieldErrors ?? {}).forEach(
            ([field, messages]) => {
              const message = messages?.[0];
              if (message) {
                form.setError(field as keyof OnboardingValues, { message });
              }
            },
          );
        })
        .catch(() => setError("Postavljanje nije uspjelo. Pokušajte ponovno."));
    });
  };

  const StepIcon = current.icon;

  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-6">
      <div className="w-full max-w-xl">
        <div className="mb-6">
          <p className="text-sm font-medium uppercase tracking-[0.2em] text-muted-foreground">
            Dobrodošli{ownerName ? `, ${ownerName}` : ""}
          </p>
          <h1 className="mt-2 text-2xl font-bold">
            Postavimo vaše poslovanje
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Dva koraka i spremni ste. Sve možete kasnije promijeniti.
          </p>
        </div>

        <div className="mb-6 flex gap-2" aria-hidden>
          {STEPS.map((entry, index) => (
            <div
              key={entry.title}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                index <= step ? "bg-primary" : "bg-border"
              }`}
            />
          ))}
        </div>

        <div className="rounded-lg border bg-white p-6 shadow-sm md:p-8">
          <div className="mb-6 flex items-start gap-3">
            <div className="rounded-md bg-primary/10 p-2 text-primary">
              <StepIcon className="size-5" />
            </div>
            <div>
              <h2 className="font-semibold">{current.title}</h2>
              <p className="text-sm text-muted-foreground">
                {current.subtitle}
              </p>
            </div>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {step === 0 ? (
                <>
                  <FormField
                    control={form.control}
                    name="businessName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Naziv poslovanja</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="npr. Studio Luna"
                            autoFocus
                            {...field}
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="businessType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Vrsta poslovanja</FormLabel>
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={isPending}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {BUSINESS_TYPES.map(([id, label]) => (
                              <SelectItem key={id} value={id}>
                                {label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="contactPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Kontakt telefon</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="npr. 091 234 5678"
                            {...field}
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormDescription>Nije obavezno.</FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              ) : (
                <>
                  <FormField
                    control={form.control}
                    name="locationName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Naziv lokacije</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="npr. Centar"
                            autoFocus
                            {...field}
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="addressLine1"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Adresa</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ulica i kućni broj"
                            {...field}
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                    <FormField
                      control={form.control}
                      name="postalCode"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Poštanski broj</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="10000"
                              {...field}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="city"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Grad</FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Zagreb"
                              {...field}
                              disabled={isPending}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="locationPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefon lokacije</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Ako se razlikuje od kontakta poslovanja"
                            {...field}
                            disabled={isPending}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}

              <FormError message={error} />

              <div className="flex items-center justify-between gap-3 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setStep((value) => Math.max(value - 1, 0))}
                  disabled={step === 0 || isPending}
                >
                  <ArrowLeft className="mr-2 size-4" />
                  Natrag
                </Button>

                {isLastStep ? (
                  <Button type="submit" disabled={isPending} className="text-white">
                    {isPending ? (
                      <Loader2 className="mr-2 size-4 animate-spin" />
                    ) : null}
                    Otvori poslovanje
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={goNext}
                    disabled={isPending}
                    className="text-white"
                  >
                    Dalje
                    <ArrowRight className="ml-2 size-4" />
                  </Button>
                )}
              </div>
            </form>
          </Form>
        </div>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Račun počinje kao besplatan demo. Sve mogućnosti su vidljive, a javne
          rezervacije i e-mail obavijesti uključuju se aktivacijom pretplate.
        </p>
      </div>
    </main>
  );
}
