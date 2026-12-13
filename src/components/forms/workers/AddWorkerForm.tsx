"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Form } from "~/components/ui/form";
import { Button } from "~/components/ui/button";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import WorkerFormInput from "./WorkerFormInput";
import { toast } from "react-hot-toast";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(2, {
    message: "Ime mora sadržavati najmanje 2 znaka.",
  }),
  email: z.string().email({
    message: "Ova e-mail adresa nije ispravna.",
  }),
  password: z.string().min(8, {
    message: "Lozinka mora sadržavati najmanje 8 znakova.",
  }),
  image: z.string().optional(),
});

const AddWorkerForm = ({
  locationId,
  onSuccess,
  onCancel,
}: {
  /** Where the worker joins; the location being viewed when omitted. */
  locationId?: string;
  onSuccess?: () => void;
  onCancel?: () => void;
}) => {
  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      image: "",
    },
  });
  const { reset } = form;
  const { isMutating, doFetch } = useMutatingFetch(reset);

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    await doFetch(
      "/api/worker/create",
      {
        method: "POST",
        body: JSON.stringify({ ...values, locationId }),
      },
      {
        onSuccessCallback: () => {
          toast.success(`Korisnik ${values.name} je uspješno dodan!`);
          onSuccess?.();
        },
        refresh: true,
      },
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
        <WorkerFormInput
          control={form.control}
          name="name"
          type="text"
          label="Ime"
          placeholder="Unesite ime djelatnika"
        />
        <WorkerFormInput
          control={form.control}
          name="email"
          type="email"
          label="E-mail"
          placeholder="Unesite e-mail djelatnika"
        />
        <WorkerFormInput
          control={form.control}
          name="password"
          type="password"
          label="Lozinka"
          placeholder="Unesite lozinku radnika"
        />
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel}>
              Odustani
            </Button>
          )}
          <Button type="submit" disabled={isMutating}>
            {isMutating ? <Loader2 className="size-4 animate-spin" /> : null}
            Dodaj djelatnika
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default AddWorkerForm;
