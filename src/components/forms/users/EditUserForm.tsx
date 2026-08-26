"use client";

import React from "react";
import * as z from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import UserFormInput, {
  SelectRoleInput,
} from "~/components/forms/users/UserFormInput";

import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";

import { toast } from "react-hot-toast";
import { Button } from "~/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { Form } from "~/components/ui/form";
import { Loader2 } from "lucide-react";
import UserAccountForm from "./UserAccountForm";
import { User } from "@prisma/client";

const formSchema = z.object({
  roleId: z.number(),
  bio: z.string().optional(),
});

const EditUserForm = ({ userData }: { userData: User }) => {
  const { isMutating, doFetch } = useMutatingFetch();

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      roleId: userData.roleId,
      bio: userData.bio ?? "",
    },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    console.log(values.bio, "values");
    await doFetch(
      "/api/user/edit",
      {
        method: "PATCH",
        body: JSON.stringify({ ...values, id: userData.id }),
      },
      {
        onSuccessCallback: (data) => {
          toast.success("User updated successfully");
          console.log(data, "updated data");
        },
        onErrorCallback: (err) => {
          toast.error(err as string);
        },
        refresh: true,
      },
    );
  };

  return (
    <Tabs defaultValue="account" className="w-full">
      <TabsList className="mb-10 w-full">
        <TabsTrigger className="w-full" value="account">
          Račun
        </TabsTrigger>
        <TabsTrigger className="w-full" value="profile">
          Profil
        </TabsTrigger>
      </TabsList>
      <TabsContent value="account">
        <UserAccountForm userData={userData} />
      </TabsContent>
      {/* PROFILE */}
      <TabsContent value="profile">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
            <SelectRoleInput
              form={form}
              name="roleId"
              label="Uloga / Privilegija"
              placeholder="Role"
            />
            <UserFormInput
              control={form.control}
              name="bio"
              type="textarea"
              label="Bio"
              placeholder="Bio"
            />
            {/* <UserFormInput
              control={form.control}
              name="profile.hasTransport"
              type="switch"
              label="Does user have transport?"
              placeholder="transport"
            /> */}
            <Button type="submit" className="ml-auto block">
              {isMutating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Spremi"
              )}
            </Button>
          </form>
        </Form>
      </TabsContent>
    </Tabs>
  );
};

export default EditUserForm;
