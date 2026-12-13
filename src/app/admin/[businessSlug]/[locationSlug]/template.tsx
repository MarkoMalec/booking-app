/**
 * A template remounts on every navigation, so each page rises in as it
 * arrives. Refreshes and in-page updates do not remount it and stay still.
 * (Not a <ViewTransition>: its snapshots ignore the scroll container's clip
 * and paint over the app bar and navigation island while they run.)
 */
export default function LocationTemplate({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] animate-in fade-in-0 slide-in-from-bottom-2 motion-reduce:animate-none">
      {children}
    </div>
  );
}
