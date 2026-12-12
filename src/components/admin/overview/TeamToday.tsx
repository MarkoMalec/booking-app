import Link from "next/link";
import { Badge } from "~/components/ui/badge";
import type { DashboardOverview } from "~/lib/dashboard/types";
import { SectionCard } from "./SectionCard";

/** Who is on the floor today, by their calendar colour, and who is away. */
export function TeamToday({ overview }: { overview: DashboardOverview }) {
  return (
    <SectionCard
      title="Tim danas"
      link={
        overview.can.viewSchedules
          ? { label: "Planer", href: `${overview.base}/smjene` }
          : undefined
      }
    >
      <ul>
        {overview.team.map((member) => (
          <li key={member.workerId}>
            <Link
              href={member.href}
              className="flex items-center gap-2.5 rounded-md py-2 hover:text-primary"
            >
              <span
                aria-hidden="true"
                className="size-2.5 shrink-0 rounded-full bg-muted-foreground"
                style={
                  member.color ? { backgroundColor: member.color } : undefined
                }
              />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {member.name}
              </span>
              {member.absenceLabel ? (
                <Badge variant="neutral">{member.absenceLabel}</Badge>
              ) : (
                <span className="text-sm tabular-nums text-muted-foreground">
                  {member.shiftLabel ?? "bez smjene"}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
