/* eslint-disable @next/next/no-img-element -- staff photos are arbitrary remote URLs */
import { monogram } from "../listing-cover";
import { ClampedText } from "./clamped-text";
import type { PortalProfile } from "~/lib/portal/profile";

/** Readable initials on whatever colour the owner picked for the worker. */
function inkFor(color: string | null) {
  const match = /^#([0-9a-f]{6})$/i.exec(color ?? "");
  if (!match) return "#ffffff";
  const value = parseInt(match[1]!, 16);
  const luminance =
    (0.299 * ((value >> 16) & 255) +
      0.587 * ((value >> 8) & 255) +
      0.114 * (value & 255)) /
    255;
  return luminance > 0.62 ? "#183126" : "#ffffff";
}

export function TeamSection({ team }: { team: PortalProfile["team"] }) {
  if (team.length === 0) return null;
  return (
    <section aria-labelledby="tim-naslov" className="mt-14">
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-sloth-ink/45">
        Ljudi iza škara i kistova
      </p>
      <h2
        id="tim-naslov"
        className="mt-2 text-2xl font-semibold tracking-[-0.04em] text-sloth-ink sm:text-3xl"
      >
        Tim
      </h2>
      <ul className="mt-5 grid gap-3 sm:grid-cols-2">
        {team.map((worker) => (
          <li
            key={worker.id}
            className="flex items-start gap-4 rounded-[1.75rem] bg-[#fffdf8] p-4 shadow-[0_24px_60px_-34px_rgba(24,49,38,0.3)] ring-1 ring-sloth-ink/5 sm:p-5"
          >
            {worker.image ? (
              <img
                src={worker.image}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-14 w-14 shrink-0 rounded-full object-cover ring-2 ring-white"
              />
            ) : (
              <span
                aria-hidden="true"
                className="grid h-14 w-14 shrink-0 place-items-center rounded-full text-base font-semibold ring-2 ring-white"
                style={{
                  backgroundColor: worker.color ?? "#315744",
                  color: inkFor(worker.color ?? "#315744"),
                }}
              >
                {monogram(worker.name)}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h3 className="wrap-break-word font-semibold tracking-[-0.02em] text-sloth-ink">
                {worker.name}
              </h3>
              {worker.bio ? (
                <ClampedText
                  text={worker.bio}
                  lines={3}
                  className="mt-1 text-sm leading-relaxed text-sloth-ink/60"
                />
              ) : (
                <p className="mt-1 text-sm text-sloth-ink/45">Stručnjak u timu</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
