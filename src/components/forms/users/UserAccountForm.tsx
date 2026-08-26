"use client";

import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Form } from "~/components/ui/form";
import { Button } from "~/components/ui/button";
import UserFormInput from "./UserFormInput";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import { toast } from "react-hot-toast";
import { Loader2 } from "lucide-react";

const formSchema = z.object({
  name: z.string().min(2, {
    message: "Ime mora sadržavati najmanje 2 znaka.",
  }),
  email: z.string().min(2, {
    message: "Ova e-mail adresa nije ispravna.",
  }),
  password: z.string().min(8, {
    message: "Lozinka mora sadržavati najmanje 8 znakova.",
  }),
  image: z.string().optional(),
});

const UserAccountForm = ({ userData }: any) => {
  const { isMutating, doFetch } = useMutatingFetch();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: userData.name,
      email: userData.email,
      password: userData.password,
      image: userData.image,
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    doFetch(
      "/api/user/edit",
      {
        method: "PATCH",
        body: JSON.stringify({ ...values, id: userData.id }),
      },
      {
        onSuccessCallback: () => {
          toast.success(`Korisnik ${values.name} je uspješno ažuriran!`);
        },
        refresh: true,
      },
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
        <UserFormInput
          control={form.control}
          name="name"
          type="text"
          label="Ime"
          placeholder="Username"
        />
        <UserFormInput
          control={form.control}
          name="email"
          type="email"
          label="E-mail"
          placeholder="Email"
        />
        <UserFormInput
          control={form.control}
          name="password"
          type="password"
          label="Lozinka"
          placeholder="Lozinka"
        />
        <Button className="ml-auto block" type="submit">
          {isMutating ? <Loader2 className="h-4 w-4 animate-spin" /> : "Spremi"}
        </Button>
      </form>
    </Form>
  );
};

export default UserAccountForm;
