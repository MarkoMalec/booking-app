import React from "react";
import { Separator } from "../ui/separator";
import { UserPlus2 } from "lucide-react";
import { buttonVariants } from "../ui/button";
import AddWorkerForm from "../forms/workers/AddWorkerForm";
import {
  ResponsiveModal,
  ResponsiveModalTrigger,
  ResponsiveModalContent,
  ResponsiveModalHeader,
  ResponsiveModalDescription,
  ResponsiveModalTitle,
} from "../ui/responsive-modal";

const AddWorkerDialog = () => {
  return (
    <ResponsiveModal>
      <ResponsiveModalTrigger
        className={`${buttonVariants()} flex items-center gap-2 font-semibold`}
      >
        <UserPlus2 className="w-5" />
        Novi djelatnik
      </ResponsiveModalTrigger>
      <ResponsiveModalContent>
        <ResponsiveModalHeader>
          <ResponsiveModalTitle className="text-center text-2xl">
            Dodaj novog djelatnika
          </ResponsiveModalTitle>
          <ResponsiveModalDescription className="text-center">
            Nakon ispunjavanja podataka, pritisnite Spremi.
          </ResponsiveModalDescription>
        </ResponsiveModalHeader>
        <Separator />
        <AddWorkerForm />
      </ResponsiveModalContent>
    </ResponsiveModal>
  );
};

export default AddWorkerDialog;
