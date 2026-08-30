"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowRight, Loader2 } from "lucide-react";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { Checkbox } from "~/components/ui/checkbox";
import { FormError } from "~/components/auth/FormError";
import { FormSuccess } from "~/components/auth/FormSuccess";
import {
  AuthShell,
  PasswordToggle,
  authFloatingLabelClass,
  authInputClass,
  authLinkClass,
  authSubmitClass,
} from "~/components/auth/auth-ui";
import { RegisterResolver, type RegisterSchema } from "~/schema/register";
import { register } from "~/app/actions/auth/register";
import { cn } from "~/lib/utils";

export const RegisterForm = () => {
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm<RegisterSchema>({
    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      acceptedTerms: false as unknown as true,
    },
    resolver: RegisterResolver,
  });

  const onSubmit = (formData: RegisterSchema) => {
    startTransition(() => {
      setError(undefined);
      setSuccess(undefined);
      register(formData)
        .then((data) => {
          if ("success" in data) {
            setSuccess("Račun je otvoren. Pripremamo vaš prostor…");
            // Straight into onboarding: the account has no business yet.
            router.push("/pokretanje");
            router.refresh();
            return;
          }
          setError(data.error);
          Object.entries(data.fieldErrors ?? {}).forEach(
            ([field, messages]) => {
              const message = messages?.[0];
              if (message) {
                form.setError(field as keyof RegisterSchema, { message });
              }
            },
          );
        })
        .catch(() => {
          setError("Registracija nije uspjela. Pokušajte ponovno.");
        });
    });
  };

  return (
    <AuthShell
      eyebrow="Booking app"
      panelTitle="Postavite salon u nekoliko minuta."
      panelPoints={[
        "Bez kartice i bez obveze",
        "Vodimo vas kroz postavljanje korak po korak",
        "Prvi termin možete primiti već danas",
      ]}
    >
      <div>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.045em] text-[#183126]">
          Otvorite račun
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/55">
          Besplatno isprobajte sve mogućnosti.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-7">
          <div className="space-y-5">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="relative">
                    <FormControl>
                      <Input
                        type="text"
                        autoComplete="name"
                        placeholder=" "
                        {...field}
                        disabled={isPending}
                        className={authInputClass}
                      />
                    </FormControl>
                    <FormLabel className={authFloatingLabelClass}>
                      Ime i prezime
                    </FormLabel>
                  </div>
                  <FormMessage className="text-[0.75rem]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="relative">
                    <FormControl>
                      <Input
                        type="email"
                        autoComplete="email"
                        placeholder=" "
                        {...field}
                        disabled={isPending}
                        className={authInputClass}
                      />
                    </FormControl>
                    <FormLabel className={authFloatingLabelClass}>
                      Email
                    </FormLabel>
                  </div>
                  <FormMessage className="text-[0.75rem]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="relative">
                    <FormControl>
                      <Input
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder=" "
                        {...field}
                        disabled={isPending}
                        className={cn(authInputClass, "pr-12")}
                      />
                    </FormControl>
                    <FormLabel className={authFloatingLabelClass}>
                      Lozinka
                    </FormLabel>
                    <PasswordToggle
                      revealed={showPassword}
                      onToggle={() => setShowPassword((value) => !value)}
                      disabled={isPending}
                    />
                  </div>
                  <FormMessage className="text-[0.75rem]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="confirmPassword"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="relative">
                    <FormControl>
                      <Input
                        type={showConfirmPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder=" "
                        {...field}
                        disabled={isPending}
                        className={cn(authInputClass, "pr-12")}
                      />
                    </FormControl>
                    <FormLabel className={authFloatingLabelClass}>
                      Ponovite lozinku
                    </FormLabel>
                    <PasswordToggle
                      revealed={showConfirmPassword}
                      onToggle={() => setShowConfirmPassword((value) => !value)}
                      disabled={isPending}
                    />
                  </div>
                  <FormMessage className="text-[0.75rem]" />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="acceptedTerms"
              render={({ field }) => (
                <FormItem className="space-y-1.5">
                  <div className="flex items-start gap-3 rounded-xl border border-[#183126]/10 bg-[#f3ecdd]/45 p-3.5">
                    <FormControl>
                      <Checkbox
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                        disabled={isPending}
                        className="mt-px h-[18px] w-[18px] rounded-[6px] border-[#183126]/30 shadow-none focus-visible:ring-2 focus-visible:ring-[#d86f3d]/40 data-[state=checked]:border-[#d86f3d] data-[state=checked]:bg-[#d86f3d] data-[state=checked]:text-[#fffdf8]"
                      />
                    </FormControl>
                    <FormLabel className="cursor-pointer text-[0.8rem] font-normal leading-snug text-[#183126]/65">
                      Prihvaćam uvjete korištenja i pravila privatnosti.
                    </FormLabel>
                  </div>
                  <FormMessage className="text-[0.75rem]" />
                </FormItem>
              )}
            />
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className={authSubmitClass}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Otvaramo račun…
              </>
            ) : (
              <>
                Otvori račun
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 space-y-3">
          <FormError message={error} />
          <FormSuccess message={success} />
        </div>

        <p className="mt-5 border-t border-[#183126]/10 pt-5 text-sm text-[#183126]/55">
          Već imate račun?{" "}
          <Link href="/prijava" className={authLinkClass}>
            Prijavite se
          </Link>
          .
        </p>
      </Form>
    </AuthShell>
  );
};
