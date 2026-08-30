"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
import { LoginResolver, type LoginSchema } from "~/schema/login";
import { login } from "~/app/actions/auth/login";
import { cn } from "~/lib/utils";

export const LoginForm = () => {
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const searchParams = useSearchParams();
  const accessMessage =
    searchParams.get("reason") === "admin-required" ||
    searchParams.get("reason") === "staff-required"
      ? "Za pristup poslovnom sučelju prijavite se ovlaštenim računom."
      : undefined;

  const form = useForm<LoginSchema>({
    defaultValues: { email: "", password: "" },
    resolver: LoginResolver,
  });

  const onSubmit = (formData: LoginSchema) => {
    startTransition(() => {
      setError(undefined);
      setSuccess(undefined);
      login(formData)
        .then((data) => {
          if (data.success) {
            setSuccess(data.success);
            router.push("/admin");
          } else if (data.error) {
            setError(data.error);
          }
        })
        .catch(() => {
          setError("Prijava nije uspjela. Pokušajte ponovno.");
        });
    });
  };

  return (
    <AuthShell
      eyebrow="Booking app"
      panelTitle="Upravljajte rasporedom na jednom mjestu."
      panelPoints={[
        "Termini, klijenti i osoblje u jednom pregledu",
        "Online rezervacije bez telefonskih poziva",
        "Automatski podsjetnici na email",
      ]}
    >
      <div>
        <h1 className="text-[1.75rem] font-semibold leading-tight tracking-[-0.045em] text-[#183126]">
          Prijavi se
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#183126]/55">
          Nastavite tamo gdje ste stali.
        </p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="mt-7">
          <div className="space-y-5">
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
                        autoComplete="current-password"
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
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className={authSubmitClass}
          >
            {isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Prijavljujemo vas…
              </>
            ) : (
              <>
                Prijavi se
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 space-y-3">
          <FormError message={error ?? accessMessage} />
          <FormSuccess message={success} />
        </div>

        <p className="mt-5 border-t border-[#183126]/10 pt-5 text-sm text-[#183126]/55">
          Nemate račun?{" "}
          <Link href="/registracija" className={authLinkClass}>
            Otvorite ga besplatno
          </Link>
          .
        </p>
        <p className="mt-3 text-[0.75rem] leading-relaxed text-[#183126]/40">
          Ne dijelite svoju lozinku ni sa kim.
        </p>
      </Form>
    </AuthShell>
  );
};
