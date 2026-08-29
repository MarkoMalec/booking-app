import {
  ResourceDirective,
  ResourcesDirective,
  Scheduler,
} from "@sloth-scheduler/react";
import { Check, Clock3, Search } from "lucide-react";

export function FrameChrome({ label }: { label: string }) {
  return (
    <div className="flex h-11 items-center justify-between border-b border-[#183126]/10 px-4 sm:px-5">
      <div className="flex gap-1.5" aria-hidden="true">
        <span className="h-2 w-2 rounded-full bg-[#d86f3d]" />
        <span className="h-2 w-2 rounded-full bg-[#183126]/20" />
        <span className="h-2 w-2 rounded-full bg-[#9ab9ae]" />
      </div>
      <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/45">
        {label}
      </span>
    </div>
  );
}

export function ScheduleMockup() {
  const days = ["Pon", "Uto", "Sri", "Čet", "Pet"];
  const appointments = [
    { day: 0, top: "18%", height: "23%", tone: "orange" },
    { day: 1, top: "46%", height: "18%", tone: "sage" },
    { day: 2, top: "24%", height: "31%", tone: "green" },
    { day: 3, top: "60%", height: "20%", tone: "orange" },
    { day: 4, top: "34%", height: "24%", tone: "sage" },
  ] as const;

  const appointmentTone = {
    orange: "border-[#d86f3d]/20 bg-[#d86f3d]/18",
    sage: "border-[#9ab9ae]/35 bg-[#9ab9ae]/28",
    green: "border-[#183126]/15 bg-[#183126]/10",
  };

  return (
    <div className="grid h-full min-h-[330px] grid-cols-[58px_1fr] bg-[#f3ecdd] sm:min-h-[520px] sm:grid-cols-[178px_1fr]">
      <aside className="flex flex-col bg-[#183126] p-3 text-[#f3ecdd] sm:p-5">
        <span className="text-sm font-semibold tracking-[-0.04em] sm:text-lg">
          sloth<span className="text-[#d86f3d]">.</span>
        </span>
        <div className="mt-10 hidden space-y-3 sm:block" aria-hidden="true">
          {["Pregled", "Termini", "Klijenti", "Tim"].map((item, index) => (
            <div
              key={item}
              className={`rounded-full px-3 py-2 text-xs ${
                index === 1
                  ? "bg-[#f3ecdd] text-[#183126]"
                  : "text-[#f3ecdd]/55"
              }`}
            >
              {item}
            </div>
          ))}
        </div>
        <div className="mt-auto hidden rounded-2xl border border-[#f3ecdd]/10 p-3 sm:block">
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#f3ecdd]/45">
            Danas
          </p>
          <p className="mt-1 text-2xl font-medium">8</p>
          <p className="text-[11px] text-[#f3ecdd]/55">termina</p>
        </div>
      </aside>

      <div className="min-w-0 p-3 sm:p-7">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#183126]/40">
              Raspored
            </p>
            <p className="mt-1 text-sm font-semibold text-[#183126] sm:text-xl">
              Tjedni pregled
            </p>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-[#183126]/10 bg-white px-3 py-2 text-[11px] text-[#183126]/55 sm:flex">
            <Clock3 className="h-3.5 w-3.5" aria-hidden="true" />
            09:00 — 20:00
          </div>
        </div>

        {/* <div className="mt-5 grid h-[248px] grid-cols-3 overflow-hidden rounded-2xl border border-[#183126]/10 bg-white sm:mt-7 sm:h-[390px] sm:grid-cols-5">
          {days.map((day, index) => (
            <div
              key={day}
              className={`relative border-[#183126]/10 ${index > 0 ? "border-l" : ""} ${index > 2 ? "hidden sm:block" : ""}`}
            >
              <div className="border-b border-[#183126]/10 py-3 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-[#183126]/45 sm:text-xs">
                {day}
              </div>
              <div className="absolute inset-x-0 bottom-0 top-10 bg-[linear-gradient(to_bottom,transparent_24%,rgba(24,49,38,0.07)_25%,transparent_26%,transparent_49%,rgba(24,49,38,0.07)_50%,transparent_51%,transparent_74%,rgba(24,49,38,0.07)_75%,transparent_76%)]" />
              {appointments
                .filter((appointment) => appointment.day === index)
                .map((appointment) => (
                  <div
                    key={`${appointment.day}-${appointment.top}`}
                    className={`absolute left-1.5 right-1.5 rounded-lg border p-1.5 sm:left-2.5 sm:right-2.5 sm:rounded-xl sm:p-2.5 ${appointmentTone[appointment.tone]}`}
                    style={{ top: appointment.top, height: appointment.height }}
                  >
                    <span className="block h-1.5 w-2/3 rounded-full bg-[#183126]/20" />
                    <span className="mt-2 hidden h-1.5 w-1/2 rounded-full bg-[#183126]/10 sm:block" />
                  </div>
                ))}
            </div>
          ))}
        </div> */}
        <Scheduler
          height={448}
          initialScrollTime={new Date(Date.now() - 30 * 60 * 1000).getHours()}
          events={[
            {
              id: "1",
              title: "Rezervacija",
              start: new Date(new Date().getTime() - 30 * 60 * 1000),
              end: new Date(new Date().getTime() + 60 * 60 * 1000),
              resourceId: 1,
            },
          ]}
        >
          <ResourcesDirective>
            <ResourceDirective
              field="workerId"
              title="worker"
              name="Djelatnici"
              textField="text"
              allowMultiple={true}
              dataSource={[
                { text: "Lana", id: 1, color: "#9ab9ae" },
                { text: "Ivana", id: 2, color: "#d86f3d" },
              ]}
            />
          </ResourcesDirective>
          <ResourcesDirective>
            <ResourceDirective
              field="serviceId"
              title="service"
              name="Usluge"
              textField="text"
              allowMultiple={true}
              colorField="color"
              dataSource={[
                { text: "Masaža", id: 1, color: "#9ab9ae" },
                { text: "Frizura", id: 2, color: "#d86f3d" },
              ]}
            />
          </ResourcesDirective>
        </Scheduler>
      </div>
    </div>
  );
}

export function TeamMockup() {
  const people = [
    { initials: "MP", width: "72%", color: "#d86f3d" },
    { initials: "IK", width: "88%", color: "#9ab9ae" },
    { initials: "LA", width: "58%", color: "#315744" },
  ];

  return (
    <div className="h-full bg-[#f3ecdd] p-5 sm:p-8">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/40">
            Tim
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#183126]">
            Dan bez preklapanja.
          </p>
        </div>
        <span className="rounded-full bg-[#183126] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#f3ecdd]">
          Uživo
        </span>
      </div>

      <div className="mt-9 space-y-4">
        {people.map((person, index) => (
          <div
            key={person.initials}
            className="rounded-2xl border border-[#183126]/10 bg-white p-4"
          >
            <div className="flex items-center gap-3">
              <span
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white"
                style={{ backgroundColor: person.color }}
              >
                {person.initials}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-3">
                  <span className="h-2 w-20 rounded-full bg-[#183126]/20" />
                  <span className="text-[10px] text-[#183126]/35">
                    {index + 6} termina
                  </span>
                </div>
                <div className="bg-[#183126]/7 mt-3 h-2 overflow-hidden rounded-full">
                  <div
                    className="h-full rounded-full bg-[#d86f3d]"
                    style={{ width: person.width }}
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function BookingMockup() {
  return (
    <div className="grid h-full place-items-center bg-[#9ab9ae] px-5 py-10 sm:px-8">
      <div className="w-full max-w-[300px] rounded-[2rem] border border-white/50 bg-[#f3ecdd] p-5 shadow-[0_28px_70px_rgba(24,49,38,0.2)]">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-[#183126]">
            Rezervacija
          </span>
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#183126] text-[#f3ecdd]">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        <p className="mt-7 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#183126]/40">
          Odaberite vrijeme
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {["09:30", "11:00", "13:30", "15:00", "17:30", "19:00"].map(
            (time, index) => (
              <span
                key={time}
                className={`rounded-full border px-2 py-2 text-center text-[10px] font-medium ${
                  index === 4
                    ? "border-[#d86f3d] bg-[#d86f3d] text-white"
                    : "border-[#183126]/10 bg-white text-[#183126]/55"
                }`}
              >
                {time}
              </span>
            ),
          )}
        </div>
        <div className="mt-7 h-11 rounded-full bg-[#183126]" />
        <div className="mx-auto mt-4 h-1.5 w-20 rounded-full bg-[#183126]/10" />
      </div>
    </div>
  );
}

export function ClientsMockup() {
  const clients = [
    { initials: "AH", color: "#d86f3d", visits: 14, tag: "Gel nokti" },
    { initials: "MB", color: "#315744", visits: 9, tag: "Šišanje" },
    { initials: "IR", color: "#9ab9ae", visits: 21, tag: "VIP" },
    { initials: "LK", color: "#183126", visits: 4, tag: "Novo" },
  ];

  return (
    <div className="h-full bg-[#f3ecdd] p-5 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#183126]/40">
            Klijenti
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-[#183126]">
            Svaki gost, zapamćen.
          </p>
        </div>
        <span className="hidden items-center gap-2 rounded-full border border-[#183126]/10 bg-white px-3 py-2 text-[11px] text-[#183126]/45 sm:flex">
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          Pretraži
        </span>
      </div>

      <div className="mt-8 space-y-3">
        {clients.map((client) => (
          <div
            key={client.initials}
            className="flex items-center gap-3 rounded-2xl border border-[#183126]/10 bg-white p-3.5"
          >
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[10px] font-semibold text-white"
              style={{ backgroundColor: client.color }}
            >
              {client.initials}
            </span>
            <div className="min-w-0 flex-1">
              <span className="block h-2 w-24 rounded-full bg-[#183126]/20" />
              <span className="mt-2 block h-1.5 w-16 rounded-full bg-[#183126]/10" />
            </div>
            <span className="rounded-full bg-[#9ab9ae]/25 px-2.5 py-1 text-[10px] font-medium text-[#183126]/60">
              {client.tag}
            </span>
            <span className="hidden text-[10px] text-[#183126]/35 sm:block">
              {client.visits} posjeta
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
