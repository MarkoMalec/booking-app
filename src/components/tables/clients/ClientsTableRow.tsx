"use client";

import React, { useRef } from "react";
import EditUserDialog from "~/components/users/EditUserDialog";
// import DeleteUserDialog from "../DeleteUserDialog";
import { TableCell, TableRow } from "~/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu";
import { MoreHorizontal, Copy, UserCircle } from "lucide-react";
import { Checkbox } from "~/components/ui/checkbox";
import { Button } from "../../ui/button";

import type { User } from "@prisma/client";
import Link from "next/link";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import toast from "react-hot-toast";
import { useAdminPath } from "~/lib/admin/useAdminPath";

type UsersTableRowProps = {
  client: User;
  onCheck: (userId: string) => void;
  onUncheck: (userId: string) => void;
  isSelected: boolean;
};

const ClientsTableRow = ({
  client,
  onCheck,
  onUncheck,
  isSelected,
}: UsersTableRowProps) => {
  const scopedAdminPath = useAdminPath();
  const checkboxRef = useRef<HTMLButtonElement>(null);

  const simulateCheckboxClick = () => {
    const checkbox = checkboxRef.current;
    if (checkbox) {
      checkbox.click();
    }
  };

  const copyUserEmail = () => {
    if (client.email) {
      void navigator.clipboard.writeText(client.email);
      toast.success("Email kopiran!");
    } else {
      toast.error("Djelatnik nema email adresu.");
    }
  };

  return (
    <TableRow
      key={client.id}
      className={`${isSelected ? "bg-muted/90" : null}`}
    >
      <TableCell onClick={simulateCheckboxClick}>
        <Checkbox
          ref={checkboxRef}
          checked={isSelected}
          onCheckedChange={(selectedUsers) =>
            selectedUsers ? onCheck(client.id) : onUncheck(client.id)
          }
        />
      </TableCell>
      <TableCell>
        <Avatar>
          <AvatarImage src={client.image ?? undefined} />
          <AvatarFallback>CN</AvatarFallback>
        </Avatar>
      </TableCell>
      <TableCell>{client.name}</TableCell>
      <TableCell>
        {client.email}

        <Copy
          size={15}
          className="ml-2 inline-block cursor-pointer"
          onClick={copyUserEmail}
        />
      </TableCell>
      <TableCell>
        <Link className="underline" href={`tel:${client.phone}`}>
          {client.phone ?? "-"}
        </Link>
      </TableCell>
      <TableCell className="text-right">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              asChild
              variant="ghost"
              className="h-8 w-8 cursor-pointer p-0"
            >
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Opcije</DropdownMenuLabel>
            <DropdownMenuItem
              onClick={copyUserEmail}
              className="cursor-pointer"
            >
              <Copy size="20" /> Kopiraj email
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <UserCircle size="20" />
              <Link
                prefetch={true}
                href={scopedAdminPath(`djelatnici/${client.id}`)}
              >
                Profil
              </Link>
            </DropdownMenuItem>
            <div className="mt-3 flex flex-col justify-stretch gap-1">
              <EditUserDialog user={client} />
              {/* <DeleteUserDialog userId={user.id} /> */}
            </div>
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
      <TableCell />
    </TableRow>
  );
};

export default ClientsTableRow;
