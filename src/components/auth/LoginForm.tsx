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
import { Checkbox } from "~/components/ui/checkbox";
import { TwoFactorStep } from "~/components/auth/TwoFactorStep";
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
import { login, type TwoFactorChallenge } from "~/app/actions/auth/login";
import { cn } from "~/lib/utils";

/** `callbackUrl` is validated by the page: always a same-site path. */
export const LoginForm = ({ callbackUrl }: { callbackUrl: string }) => {
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [challenge, setChallenge] = useState<TwoFactorChallenge | null>(null);
  const router = useRouter();
  const searchParams = useSearchParams();
  const accessMessage =
    searchParams.get("reason") === "admin-required" ||
    searchParams.get("reason") === "staff-required"
      ? "Za pristup poslovnom sučelju prijavite se ovlaštenim računom."
      : undefined;

  const form = useForm<LoginSchema>({
    defaultValues: { email: "", password: "", remember: false },
    resolver: LoginResolver,
  });

  const enter = () => {
    setSuccess("Prijava uspješna");
    router.replace(callbackUrl);
    router.refresh();
  };

  const onSubmit = (formData: LoginSchema) => {
    startTransition(async () => {
      setError(undefined);
      setSuccess(undefined);
      try {
        const result = await login(formData);
        if ("success" in result) enter();
        else if ("twoFactor" in result) setChallenge(result.twoFactor);
        else setError(result.error);
      } catch {
        setError("Prijava nije uspjela. Pokušajte ponovno.");
      }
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
      {challenge ? (
        <TwoFactorStep
          email={form.getValues("email")}
          remember={form.getValues("remember")}
          challenge={challenge}
          onSuccess={enter}
          onRestart={(message) => {
            setChallenge(null);
            form.setValue("password", "");
            setError(message);
          }}
        />
      ) : (
      <>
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

          <FormField
            control={form.control}
            name="remember"
            render={({ field }) => (
              <FormItem className="mt-4">
                <label className="flex min-h-11 w-fit cursor-pointer items-center gap-3 text-sm text-[#183126]/70 select-none">
                  <FormControl>
                    <Checkbox
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      disabled={isPending}
                      className="size-5 rounded-md border-[#183126]/25 data-checked:border-[#d86f3d] data-checked:bg-[#d86f3d] focus-visible:ring-[#d86f3d]/30"
                    />
                  </FormControl>
                  <span>
                    Zapamti me
                    <span className="text-[#183126]/40"> · 90 dana</span>
                  </span>
                </label>
              </FormItem>
            )}
          />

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
      </>
      )}
    </AuthShell>
  );
};
