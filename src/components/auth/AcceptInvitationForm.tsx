"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ArrowRight, Loader2, Mail } from "lucide-react";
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
import {
  PasswordToggle,
  authFloatingLabelClass,
  authInputClass,
  authSubmitClass,
} from "~/components/auth/auth-ui";
import {
  AcceptInvitationResolver,
  type AcceptInvitationSchema,
} from "~/schema/register";
import { acceptWorkerInvitation } from "~/app/actions/auth/accept-invitation";
import { cn } from "~/lib/utils";

export function AcceptInvitationForm({
  token,
  email,
  defaultName,
}: {
  token: string;
  email: string;
  defaultName: string;
}) {
  const [error, setError] = useState<string | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const form = useForm<AcceptInvitationSchema>({
    defaultValues: {
      name: defaultName,
      password: "",
      confirmPassword: "",
      acceptedTerms: false as unknown as true,
    },
    resolver: AcceptInvitationResolver,
  });

  const onSubmit = (values: AcceptInvitationSchema) => {
    startTransition(async () => {
      setError(undefined);
      try {
        const result = await acceptWorkerInvitation(token, values);
        if ("success" in result) {
          router.push("/admin");
          router.refresh();
          return;
        }
        setError(result.error);
        Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) => {
          const message = messages?.[0];
          if (message) {
            form.setError(field as keyof AcceptInvitationSchema, { message });
          }
        });
      } catch {
        setError("Pridruživanje nije uspjelo. Pokušajte ponovno.");
      }
    });
  };

  const passwordField = (
    name: "password" | "confirmPassword",
    label: string,
  ) => (
    <FormField
      control={form.control}
      name={name}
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
            <FormLabel className={authFloatingLabelClass}>{label}</FormLabel>
            {name === "password" && (
              <PasswordToggle
                revealed={showPassword}
                onToggle={() => setShowPassword((value) => !value)}
                disabled={isPending}
              />
            )}
          </div>
          <FormMessage className="text-[0.75rem]" />
        </FormItem>
      )}
    />
  );

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="mt-7">
        <div className="space-y-5">
          <div className="flex items-center gap-2.5 rounded-xl border border-[#183126]/10 bg-[#f3ecdd]/45 px-3.5 py-3 text-sm text-[#183126]/70">
            <Mail className="size-4 shrink-0 text-[#183126]/45" />
            <span className="truncate">{email}</span>
          </div>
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
                      autoFocus={!defaultName}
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
          {passwordField("password", "Lozinka")}
          {passwordField("confirmPassword", "Ponovite lozinku")}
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
                      className="mt-px h-[18px] w-[18px] rounded-[6px] border-[#183126]/30 shadow-none focus-visible:ring-2 focus-visible:ring-[#d86f3d]/40 data-checked:border-[#d86f3d] data-checked:bg-[#d86f3d] data-checked:text-[#fffdf8]"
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

        <Button type="submit" disabled={isPending} className={authSubmitClass}>
          {isPending ? (
            <>
              <Loader2 className="animate-spin" />
              Pridružujemo vas…
            </>
          ) : (
            <>
              Pridruži se timu
              <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
            </>
          )}
        </Button>
        <div className="mt-5">
          <FormError message={error} />
        </div>
      </form>
    </Form>
  );
}
