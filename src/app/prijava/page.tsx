import { type Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "~/components/auth/LoginForm";
import { auth } from "~/server/auth";

export const metadata: Metadata = { title: "Prijava" };

/** Only a same-site path: `//evil.com` and `/\evil.com` are other sites. */
function safePath(value: string | string[] | undefined): string {
  return typeof value === "string" && /^\/(?![/\\])/.test(value)
    ? value
    : "/admin";
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [session, params] = await Promise.all([auth(), searchParams]);
  const callbackUrl = safePath(params.callbackUrl);

  // Already signed in: straight on. Not when a page sent us here with a
  // `reason` (signed in, but without access) -- that would loop.
  if (session?.user && !params.reason) redirect(callbackUrl);

  return (
    <Suspense>
      <LoginForm callbackUrl={callbackUrl} />
    </Suspense>
  );
}
