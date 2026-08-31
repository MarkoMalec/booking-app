"use client";

import { useState } from "react";
import { LoaderCircle, UserCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "~/components/ui/button";

/**
 * Links the signed-in owner or manager to the active location as a worker.
 *
 * Their address already belongs to their own account, so "Kreiraj novog
 * djelatnika" can never add them; this reuses that account instead.
 */
export function AddSelfAsWorkerButton() {
  const [pending, setPending] = useState(false);
  const router = useRouter();

  const addSelf = async () => {
    setPending(true);
    try {
      const response = await fetch("/api/admin/workers/self", {
        method: "POST",
      });
      const body = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok)
        throw new Error(body.error ?? "Dodavanje nije uspjelo.");
      toast.success(body.message ?? "Dodani ste kao djelatnik.");
      router.refresh();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Dodavanje nije uspjelo.",
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      className="w-full sm:w-auto"
      disabled={pending}
      onClick={addSelf}
    >
      {pending ? (
        <LoaderCircle className="size-4 animate-spin" />
      ) : (
        <UserCheck className="size-4" />
      )}
      Dodaj sebe kao djelatnika
    </Button>
  );
}
