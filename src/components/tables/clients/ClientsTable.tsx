"use client";

import React, { useState } from "react";
import { useMutatingFetch } from "~/lib/hooks/useMutatingFetch";
import toast from "react-hot-toast";
import {
  Table,
  TableBody,
  TableCaption,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { Loader2, Trash2 } from "lucide-react";
import { Button } from "../../ui/button";
import WorkersTableRow from "./ClientsTableRow";

interface UserTableProps {
  clients: any;
}

const ClientsTable = ({ clients }: UserTableProps) => {
  const { isMutating, doFetch } = useMutatingFetch();
  const [selectedUsers, setSelectedUsers] = useState<string[]>([]);

  const onCheck = (userId: string) => {
    setSelectedUsers((prevSelectedUsers) => [...prevSelectedUsers, userId]);
  };

  const onUncheck = (userId: string) => {
    setSelectedUsers((prevSelectedUsers) =>
      prevSelectedUsers.filter((id) => id !== userId),
    );
  };

  const bulkUsersDelete = async (selectedUsers: string[]) => {

  await doFetch(
    "/api/users/bulkDelete",
    {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        userIds: selectedUsers, // Send the array of user IDs
      }),
    },
    {
      // The success callback is now a property within this object
      onSuccessCallback: () => {
        toast.success("Users deleted successfully");
        setSelectedUsers([]); // Clear the selection on success
      },
      refresh: true,
    }
  );
};


  return (
    <>
      <Table>
        <TableCaption>Tablica svih djelatnika.</TableCaption>
        <TableHeader>
          <TableRow>
            <TableHead></TableHead>
            <TableHead className="w-[80px]">{""}</TableHead>
            <TableHead>Ime</TableHead>
            <TableHead>E-mail</TableHead>
            <TableHead>Broj telefona</TableHead>
            {/* <TableHead className="w-[100px]">Role</TableHead> */}
            <TableHead className="text-right">Opcije</TableHead>
            <TableHead className="w-[100px]">{""}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {clients.map((client: any) => (
            <WorkersTableRow
              key={client.id}
              client={client}
              onCheck={onCheck}
              onUncheck={onUncheck}
              isSelected={selectedUsers.includes(client.id)}
            />
          ))}
        </TableBody>
      </Table>
      {selectedUsers.length ? (
        <Button disabled={isMutating && true} asChild>
          <button onClick={() => bulkUsersDelete(selectedUsers)}>
            {isMutating ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Trash2 className="mr-2 w-4" />
            )}
            Delete selected users
          </button>
        </Button>
      ) : null}
    </>
  );
}


export default ClientsTable;
