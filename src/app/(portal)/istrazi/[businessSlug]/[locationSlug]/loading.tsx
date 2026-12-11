const bone = "animate-pulse rounded-[1.75rem] bg-sloth-ink/[0.06] motion-reduce:animate-none";

export default function ProfileLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <span className="sr-only">Učitavanje profila salona…</span>
      <div className="h-16 border-b border-sloth-ink/[0.06]" />
      <div className="container pt-8">
        <div className={`${bone} mb-5 h-4 w-48 !rounded-full`} />
        <div className="grid gap-3 rounded-[2rem] bg-[#fffdf8] p-3 ring-1 ring-sloth-ink/5 lg:grid-cols-[5fr_7fr] lg:gap-6">
          <div className={`${bone} h-48 !rounded-[1.5rem] sm:h-60 lg:h-[340px]`} />
          <div className="flex flex-col justify-center gap-5 p-2 sm:p-4">
            <div className={`${bone} h-7 w-32 !rounded-full`} />
            <div className={`${bone} h-12 w-3/4`} />
            <div className={`${bone} h-4 w-2/3 !rounded-full`} />
            <div className="flex gap-3">
              <div className={`${bone} h-12 w-40 !rounded-full`} />
              <div className={`${bone} h-12 w-12 !rounded-full`} />
              <div className={`${bone} h-12 w-12 !rounded-full`} />
            </div>
          </div>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className={`${bone} h-[68px] !rounded-2xl`} />
          ))}
        </div>
        <div className="mt-12 grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
          <div className="space-y-3">
            <div className={`${bone} h-9 w-40 !rounded-full`} />
            <div className={`${bone} h-12 !rounded-full`} />
            {Array.from({ length: 5 }).map((_, index) => (
              <div key={index} className={`${bone} h-24`} />
            ))}
          </div>
          <div className="space-y-4">
            <div className={`${bone} h-[380px]`} />
            <div className={`${bone} h-32`} />
          </div>
        </div>
      </div>
    </div>
  );
}
