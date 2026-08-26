import {
  ResponsiveModal,
  ResponsiveModalContent,
  ResponsiveModalDescription,
  ResponsiveModalHeader,
  ResponsiveModalTitle,
  ResponsiveModalTrigger,
} from "../ui/responsive-modal";
import { Separator } from "../ui/separator";
import { UserCog } from "lucide-react";
import { buttonVariants } from "../ui/button";
import EditUserForm from "~/components/forms/users/EditUserForm";
import ProfilePhoto from "./ProfilePhoto";
import { User } from "@prisma/client";
import { Button } from "../ui/button";

const EditUserDialog = ({ user }: { user: User }) => {
  return (
    <ResponsiveModal>
      <Button
        asChild
        className={`${buttonVariants({ variant: "default" })} w-full`}
      >
        <ResponsiveModalTrigger className="block">
          <UserCog />
          Uredi
        </ResponsiveModalTrigger>
      </Button>
      <ResponsiveModalContent>
        <ResponsiveModalHeader className="flex-row gap-4">
          <ProfilePhoto userId={user.id} photo={user.image} />
          <div>
            <ResponsiveModalTitle className="text-center text-sm">
              Korisnik
            </ResponsiveModalTitle>
            <ResponsiveModalTitle className="text-center text-3xl font-bold">
              {user.name}
            </ResponsiveModalTitle>
            <ResponsiveModalDescription className="text-center">
              Spremiti nakon izmjene podataka.
            </ResponsiveModalDescription>
          </div>
        </ResponsiveModalHeader>
        <Separator />
        <EditUserForm userData={user} />
      </ResponsiveModalContent>
    </ResponsiveModal>
  );
};

export default EditUserDialog;
