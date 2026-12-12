/**
 * Likely duplicate client profiles. Exact phone and e-mail duplicates cannot
 * exist (both are unique per business), so this looks for the near-misses
 * that slip through: the same name typed twice, or one number saved with and
 * without the country code ("+385 91…" and "091…").
 */

export type DuplicateCandidate = {
  id: string;
  name: string;
  normalizedPhone: string | null;
};

export type DuplicateGroup = {
  reason: "isto ime" | "isti telefon";
  clients: DuplicateCandidate[];
};

/** Lower case, no diacritics, single spaces: "Ana  Kovač" equals "ana kovac". */
export function nameKey(name: string) {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** The last 8 digits, which survive a country code or a leading 0. */
export function phoneKey(phone: string | null) {
  return phone && phone.length >= 8 ? phone.slice(-8) : null;
}

export function duplicateClientGroups(
  clients: DuplicateCandidate[],
): DuplicateGroup[] {
  const groups: DuplicateGroup[] = [];
  const seen = new Set<string>();
  const collect = (
    reason: DuplicateGroup["reason"],
    key: (client: DuplicateCandidate) => string | null,
  ) => {
    const byKey = new Map<string, DuplicateCandidate[]>();
    for (const client of clients) {
      const value = key(client);
      if (!value) continue;
      byKey.set(value, [...(byKey.get(value) ?? []), client]);
    }
    for (const members of byKey.values()) {
      if (members.length < 2) continue;
      // The same set found by both rules is listed once.
      const signature = members
        .map((client) => client.id)
        .sort()
        .join(",");
      if (seen.has(signature)) continue;
      seen.add(signature);
      groups.push({ reason, clients: members });
    }
  };
  collect("isti telefon", (client) => phoneKey(client.normalizedPhone));
  collect("isto ime", (client) => nameKey(client.name) || null);
  return groups;
}
