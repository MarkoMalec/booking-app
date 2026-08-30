import Link from "next/link";
import { CalendarOff, Users, UsersRound } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { cn } from "~/lib/utils";
import { appointmentsLabel, durationLabel, timeLabel } from "~/lib/dashboard/labels";
import type { DashboardOverview, OverviewTeamMember } from "~/lib/dashboard/types";
import { EmptyPanel, SectionCard } from "./SectionCard";

/**
 * Who is on the floor today and how full they already are.
 *
 * The bar is booked time against rostered time, so a half-empty column is
 * visible before it becomes a lost afternoon.
 */
export function TeamToday({ overview }: { overview: DashboardOverview }) {
  const { team } = overview;
  const working = team.filter((member) => !member.absenceLabel);

  return (
    <SectionCard
      title="Tim danas"
      description={
        working.length
          ? `${working.length} ${working.length === 1 ? "djelatnik na rasporedu" : "djelatnika na rasporedu"}`
          : undefined
      }
      icon={UsersRound}
      action={
        overview.can.viewWorkers
          ? { label: "Djelatnici", href: `${overview.base}/djelatnici` }
          : undefined
      }
      contentClassName="pt-0"
    >
      {team.length === 0 ? (
        <EmptyPanel
          icon={Users}
          title="Danas nitko nije na rasporedu"
          hint="Smjene se planiraju u planeru smjena."
        />
      ) : (
        <ul className="space-y-3">
          {team.map((member) => (
            <TeamRow key={member.workerId} member={member} overview={overview} />
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

function TeamRow({
  member,
  overview,
}: {
  member: OverviewTeamMember;
  overview: DashboardOverview;
}) {
  const load =
    member.rosteredMinutes && member.rosteredMinutes > 0
      ? Math.min(100, Math.round((member.bookedMinutes / member.rosteredMinutes) * 100))
      : null;

  return (
    <li>
      <Link
        href={member.href}
        className="flex items-center gap-3 rounded-xl px-1 py-1 transition-colors hover:bg-muted/50"
      >
        <Avatar className="size-9 shrink-0">
          {member.image && <AvatarImage src={member.image} alt="" />}
          <AvatarFallback
            className="text-xs font-medium"
            style={
              member.color
                ? { backgroundColor: `${member.color}22`, color: member.color }
                : undefined
            }
          >
            {initials(member.name)}
          </AvatarFallback>
        </Avatar>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium">{member.name}</p>
            {member.absenceLabel ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                <CalendarOff className="size-3" />
                {member.absenceLabel}
              </span>
            ) : (
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {member.visits ? appointmentsLabel(member.visits) : "slobodno"}
              </span>
            )}
          </div>

          {!member.absenceLabel && (
            <>
              {load !== null && (
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      load >= 80 ? "bg-primary" : "bg-primary/60",
                    )}
                    style={{ width: `${member.visits ? Math.max(load, 4) : 0}%` }}
                  />
                </div>
              )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                {member.shiftLabel ?? "Bez definirane smjene"}
                {" · "}
                {load === null
                  ? `${durationLabel(member.bookedMinutes)} zauzeto`
                  : `${load}% popunjeno`}
                {member.nextStart &&
                  ` · sljedeći u ${timeLabel(member.nextStart, overview.timezone)}`}
              </p>
            </>
          )}
        </div>
      </Link>
    </li>
  );
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}
