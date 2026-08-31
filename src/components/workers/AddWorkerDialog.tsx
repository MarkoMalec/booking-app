"use client";

import { useState } from "react";
import { UserPlus2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Button } from "~/components/ui/button";
import AddWorkerForm from "../forms/workers/AddWorkerForm";

const AddWorkerDialog = () => {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="w-full sm:w-auto">
          <UserPlus2 className="size-4" />
          Kreiraj novog djelatnika
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overflow-x-hidden sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Kreiraj novog djelatnika</DialogTitle>
          <DialogDescription>
            Otvara novi korisnički račun i dodjeljuje ga ovoj lokaciji. Za
            vlastiti račun upotrijebite „Dodaj sebe kao djelatnika”.
          </DialogDescription>
        </DialogHeader>
        <AddWorkerForm
          onSuccess={() => setOpen(false)}
          onCancel={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
};

export default AddWorkerDialog;
