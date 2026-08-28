export interface IdentifiableEvent {
  id: string | number;
}

export interface PendingEventOverlay<TEvent extends IdentifiableEvent> {
  sequence: number;
  event: TEvent | null;
}

export function applyPendingEventOverlays<TEvent extends IdentifiableEvent>(
  serverEvents: readonly TEvent[],
  pending: ReadonlyMap<string, PendingEventOverlay<TEvent>>,
): TEvent[] {
  const merged = new Map(
    serverEvents.map((event) => [String(event.id), event] as const),
  );

  for (const [eventId, overlay] of pending) {
    if (overlay.event) merged.set(eventId, overlay.event);
    else merged.delete(eventId);
  }

  return [...merged.values()];
}

export function upsertVersionedEvent<TEvent extends IdentifiableEvent>(
  events: readonly TEvent[],
  incoming: TEvent,
  getVersion: (event: TEvent) => number | null,
): TEvent[] {
  const eventId = String(incoming.id);
  const existingIndex = events.findIndex(
    (event) => String(event.id) === eventId,
  );
  if (existingIndex < 0) return [...events, incoming];

  const existing = events[existingIndex];
  if (!existing) return [...events, incoming];
  const existingVersion = getVersion(existing);
  const incomingVersion = getVersion(incoming);
  if (
    existingVersion !== null &&
    incomingVersion !== null &&
    incomingVersion < existingVersion
  ) {
    return [...events];
  }

  const next = [...events];
  next[existingIndex] = incoming;
  return next;
}

export function mergeVersionedSnapshot<TEvent extends IdentifiableEvent>(
  current: readonly TEvent[],
  incoming: readonly TEvent[],
  getVersion: (event: TEvent) => number | null,
): TEvent[] {
  const currentById = new Map(
    current.map((event) => [String(event.id), event] as const),
  );

  return incoming.map((event) => {
    const existing = currentById.get(String(event.id));
    if (!existing) return event;
    const existingVersion = getVersion(existing);
    const incomingVersion = getVersion(event);
    return existingVersion !== null &&
      incomingVersion !== null &&
      existingVersion > incomingVersion
      ? existing
      : event;
  });
}
