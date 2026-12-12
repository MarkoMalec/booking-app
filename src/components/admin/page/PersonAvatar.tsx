import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { cn } from "~/lib/utils";

export function initialsOf(name: string | null | undefined) {
  return (name ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

/** A person's photo, or their initials on their calendar colour. */
export function PersonAvatar({
  name,
  image,
  color,
  className,
}: {
  name: string | null | undefined;
  image?: string | null;
  /** The worker's calendar colour, stored per worker. */
  color?: string | null;
  className?: string;
}) {
  return (
    <Avatar className={cn("size-9 shrink-0", className)}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback
        className="text-xs font-semibold text-foreground"
        style={color ? { backgroundColor: color } : undefined}
      >
        {initialsOf(name)}
      </AvatarFallback>
    </Avatar>
  );
}
