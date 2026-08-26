"use client";

import { useTransition } from "react";
import { useForm } from "react-hook-form";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "~/components/ui/form";
import { Input } from "~/components/ui/input";
import { Button } from "~/components/ui/button";
import { LoginResolver, type LoginSchema } from "~/schema/login";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { FormError } from "~/components/auth/FormError";
import { FormSuccess } from "~/components/auth/FormSuccess";
import { login } from "~/app/actions/auth/login";
import { Loader2 } from "lucide-react";

export const LoginForm = () => {
  const [error, setError] = useState<string | undefined>();
  const [success, setSuccess] = useState<string | undefined>();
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
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="flex w-full max-w-2xl overflow-hidden rounded-lg border bg-white shadow-lg">
        {/* Left Side: Form */}
        <div className="flex w-full items-center justify-start p-8 md:w-1/2">
          <div className="w-full">
            <h1 className="mb-6 text-2xl font-bold">Prijavi se</h1>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)}>
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type="email"
                              placeholder=" "
                              {...field}
                              disabled={isPending}
                              className="peer"
                            />
                            <FormLabel className="absolute start-1 top-2 z-10 origin-[0] -translate-y-4 scale-75 transform bg-white px-2 text-sm text-gray-500 duration-300 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:px-2 peer-focus:text-blue-600 dark:bg-gray-900 dark:text-gray-400 peer-focus:dark:text-blue-500 rtl:peer-focus:left-auto rtl:peer-focus:translate-x-1/4">
                              Email
                            </FormLabel>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormControl>
                          <div className="relative">
                            <Input
                              type="password"
                              placeholder=" "
                              {...field}
                              disabled={isPending}
                              className="peer"
                            />
                            <FormLabel className="absolute start-1 top-2 z-10 origin-[0] -translate-y-4 scale-75 transform bg-white px-2 text-sm text-gray-500 duration-300 peer-placeholder-shown:top-1/2 peer-placeholder-shown:-translate-y-1/2 peer-placeholder-shown:scale-100 peer-focus:top-2 peer-focus:-translate-y-4 peer-focus:scale-75 peer-focus:px-2 peer-focus:text-blue-600 dark:bg-gray-900 dark:text-gray-400 peer-focus:dark:text-blue-500 rtl:peer-focus:left-auto rtl:peer-focus:translate-x-1/4">
                              Lozinka
                            </FormLabel>
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
                <Button
                  type="submit"
                  disabled={isPending}
                  className="mt-4 w-full text-center text-white"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    </>
                  ) : (
                    "Login"
                  )}
                </Button>
              </form>
              <FormDescription className="my-4">
                Ne djelite svoju lozinku ni sa kim.
              </FormDescription>
              <FormError message={error ?? accessMessage} />
              <FormSuccess message={success} />
            </Form>
          </div>
        </div>

        <div className="hidden w-1/2 p-3 md:block">
          <div className="flex h-full min-h-[400px] items-end rounded-lg bg-gradient-to-br from-orange-100 via-primary/40 to-orange-300 p-8">
            <div>
              <p className="text-sm font-medium uppercase tracking-[0.2em]">
                Booking App
              </p>
              <p className="mt-2 text-2xl font-semibold">
                Upravljajte rasporedom na jednom mjestu.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
