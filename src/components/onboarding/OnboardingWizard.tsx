"use client";

import { Fragment, useState, useTransition } from "react";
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
  AuthShell,
  authFloatingLabelClass,
  authGhostClass,
  authInputClass,
  authSelectClass,
  authStaticLabelClass,
  authSubmitClass,
} from "~/components/auth/auth-ui";
import {
  BUSINESS_TYPES,
  onboardingSchema,
  type OnboardingValues,
} from "~/lib/onboarding/contracts";
import { createWorkspace } from "~/app/actions/onboarding/createWorkspace";
import { cn } from "~/lib/utils";

/* The wizard is the third auth screen, not a dashboard page: an owner arrives
   here straight from /registracija, so it keeps the same cream shell, mascot
   and ember accent rather than switching palettes mid sign-up. */

const STEPS = [
  {
    title: "Vaše poslovanje",
    subtitle: "Osnovni podaci koje klijenti vide na rezervacijama.",
    icon: Building2,
    fields: ["businessName", "businessType", "contactPhone"],
    panelTitle: "Recite nam nešto o svom poslovanju.",
    panelPoints: [
      "Naziv koji klijenti vide pri rezervaciji",
      "Vrstu i kontakt mijenjate kad god želite",
      "Ništa od ovoga nije zauvijek",
    ],
  },
  {
    title: "Prva lokacija",
    subtitle:
      "Svako poslovanje ima barem jednu lokaciju. Kasnije ih možete dodati još.",
    icon: MapPin,
    fields: ["locationName", "addressLine1", "postalCode", "city", "locationPhone"],
    panelTitle: "Gdje vas klijenti pronalaze?",
    panelPoints: [
      "Samo naziv lokacije je obavezan",
      "Radno vrijeme postavljate odmah nakon ovoga",
      "Nove lokacije dodajete u postavkama",
    ],
  },
] as const;

/* The label covers the input while it is empty, so the example only appears
   once focus floats the label out of the way. */
const onboardingInputClass = cn(
  authInputClass,
  "focus:placeholder:text-[#183126]/35",
);

const primaryActionClass = cn(
  authSubmitClass,
  "mt-0 ml-auto w-auto min-w-42 px-6",
);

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
    setStep((value) => Math.min(value + 1, STEPS.length - 1));
  };

  const onSubmit = (values: OnboardingValues) => {
    // A submit can only ever mean "finish". Anything that raises one while an
    // earlier step is still open would open the workspace with values the owner
    // has not seen yet, so it is refused rather than trusted.
    if (!isLastStep) return;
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
    <AuthShell
      eyebrow={`Korak ${step + 1} od ${STEPS.length}`}
      panelTitle={current.panelTitle}
      panelPoints={[...current.panelPoints]}
    >
      <div>
        <p className="text-[0.68rem] font-medium uppercase tracking-[0.28em] text-[#d86f3d]">
          Dobrodošli{ownerName ? `, ${ownerName}` : ""}
        </p>
        <h1 className="mt-2 text-[1.75rem] font-semibold leading-tight tracking-[-0.045em] text-[#183126]">
          Postavimo vaše poslovanje
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/55">
          Dva koraka i spremni ste. Sve možete kasnije promijeniti.
        </p>
      </div>

      <div className="mt-6 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {STEPS.map((entry, index) => (
            <div
              key={entry.title}
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-300",
                index <= step ? "bg-[#d86f3d]" : "bg-[#183126]/10",
              )}
            />
          ))}
        </div>
        <p className="text-[0.7rem] font-medium tabular-nums text-[#183126]/45">
          {step + 1}/{STEPS.length}
        </p>
      </div>

      <div className="mt-7 flex items-start gap-3">
        <span
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#d86f3d]/12 text-[#d86f3d]"
        >
          <StepIcon className="size-[18px]" />
        </span>
        <div>
          <h2 className="text-[15px] font-semibold text-[#183126]">
            {current.title}
          </h2>
          <p className="mt-0.5 text-[0.8rem] leading-snug text-[#183126]/55">
            {current.subtitle}
          </p>
        </div>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-6">
          <div className="space-y-5">
            {/*
              Keyed for the same reason the buttons below are, and the bug here
              was uglier. Two unkeyed fragments in one slot let React match the
              steps child-by-child: the business-name input became the location
              -name input and kept its value, and the business-type Select fed
              its enum ("OTHER") straight into the address field. Distinct keys
              tear the old step down instead of renaming its fields.
            */}
            {step === 0 ? (
              <Fragment key="step-business">
                <FormField
                  control={form.control}
                  name="businessName"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="npr. Studio Luna"
                            autoFocus
                            {...field}
                            disabled={isPending}
                            className={onboardingInputClass}
                          />
                        </FormControl>
                        <FormLabel className={authFloatingLabelClass}>
                          Naziv poslovanja
                        </FormLabel>
                      </div>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="businessType"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <Select
                          value={field.value}
                          onValueChange={field.onChange}
                          disabled={isPending} items={[...BUSINESS_TYPES.map(([id, label]) => ({ value: id, label: <>{label}</> }))]}
                        >
                          <FormControl>
                            <SelectTrigger className={authSelectClass}>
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
                        <FormLabel className={authStaticLabelClass}>
                          Vrsta poslovanja
                        </FormLabel>
                      </div>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="contactPhone"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="npr. 091 234 5678"
                            {...field}
                            disabled={isPending}
                            className={onboardingInputClass}
                          />
                        </FormControl>
                        <FormLabel className={authFloatingLabelClass}>
                          Kontakt telefon
                        </FormLabel>
                      </div>
                      <FormDescription className="text-[0.72rem] text-[#183126]/45">
                        Nije obavezno.
                      </FormDescription>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
              </Fragment>
            ) : (
              <Fragment key="step-location">
                <FormField
                  control={form.control}
                  name="locationName"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="npr. Centar"
                            autoFocus
                            {...field}
                            disabled={isPending}
                            className={onboardingInputClass}
                          />
                        </FormControl>
                        <FormLabel className={authFloatingLabelClass}>
                          Naziv lokacije
                        </FormLabel>
                      </div>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="addressLine1"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="Ulica i kućni broj"
                            {...field}
                            disabled={isPending}
                            className={onboardingInputClass}
                          />
                        </FormControl>
                        <FormLabel className={authFloatingLabelClass}>
                          Adresa
                        </FormLabel>
                      </div>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
                <div className="grid gap-4 sm:grid-cols-[1fr_2fr]">
                  <FormField
                    control={form.control}
                    name="postalCode"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <div className="relative">
                          <FormControl>
                            <Input
                              placeholder="10000"
                              {...field}
                              disabled={isPending}
                              className={onboardingInputClass}
                            />
                          </FormControl>
                          <FormLabel className={authFloatingLabelClass}>
                            Poštanski broj
                          </FormLabel>
                        </div>
                        <FormMessage className="text-[0.75rem]" />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="city"
                    render={({ field }) => (
                      <FormItem className="space-y-1.5">
                        <div className="relative">
                          <FormControl>
                            <Input
                              placeholder="Zagreb"
                              {...field}
                              disabled={isPending}
                              className={onboardingInputClass}
                            />
                          </FormControl>
                          <FormLabel className={authFloatingLabelClass}>
                            Grad
                          </FormLabel>
                        </div>
                        <FormMessage className="text-[0.75rem]" />
                      </FormItem>
                    )}
                  />
                </div>
                <FormField
                  control={form.control}
                  name="locationPhone"
                  render={({ field }) => (
                    <FormItem className="space-y-1.5">
                      <div className="relative">
                        <FormControl>
                          <Input
                            placeholder="Ako se razlikuje od kontakta poslovanja"
                            {...field}
                            disabled={isPending}
                            className={onboardingInputClass}
                          />
                        </FormControl>
                        <FormLabel className={authFloatingLabelClass}>
                          Telefon lokacije
                        </FormLabel>
                      </div>
                      <FormMessage className="text-[0.75rem]" />
                    </FormItem>
                  )}
                />
              </Fragment>
            )}
          </div>

          <FormError message={error} className="mt-5" />

          <div className="mt-7 flex items-center gap-3">
            {step > 0 ? (
              <Button
                key="back"
                type="button"
                variant="ghost"
                onClick={() => setStep((value) => Math.max(value - 1, 0))}
                disabled={isPending}
                className={authGhostClass}
              >
                <ArrowLeft />
                Natrag
              </Button>
            ) : null}

            {/*
              The keys matter. Without them React reconciles these two into one
              <button> and only swaps its props, so the click that moved the
              wizard to step 2 re-rendered its own button as type "submit"
              before the browser ran that click's default action -- and the
              browser then submitted the form the owner had not filled in yet.
              Separate nodes keep the advance click harmless.
            */}
            {isLastStep ? (
              <Button
                key="finish"
                type="submit"
                disabled={isPending}
                className={primaryActionClass}
              >
                {isPending ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Otvaramo…
                  </>
                ) : (
                  "Otvori poslovanje"
                )}
              </Button>
            ) : (
              <Button
                key="next"
                type="button"
                onClick={goNext}
                disabled={isPending}
                className={primaryActionClass}
              >
                Dalje
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Button>
            )}
          </div>
        </form>
      </Form>

      <p className="mt-6 border-t border-[#183126]/10 pt-5 text-[0.75rem] leading-relaxed text-[#183126]/45">
        Račun počinje kao besplatan demo. Sve mogućnosti su vidljive, a javne
        rezervacije i e-mail obavijesti uključuju se aktivacijom pretplate.
      </p>
    </AuthShell>
  );
}
