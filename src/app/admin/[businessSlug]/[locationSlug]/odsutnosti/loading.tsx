export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-(--breakpoint-2xl) animate-pulse space-y-6 pb-12">
      <div className="h-24 rounded-2xl bg-muted" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-24 rounded-xl bg-muted" />
        ))}
      </div>
      <div className="h-[460px] rounded-xl bg-muted" />
    </div>
  );
}
