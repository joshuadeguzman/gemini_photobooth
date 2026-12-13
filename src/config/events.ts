/**
 * Events the booth has been to. Guests pick one before choosing a place, each
 * event has its own places (see `event` on every scene in src/scenes/), and the
 * gallery shows one tab per event.
 *
 * To add an event: add it here, then add scenes with `event: "<id>"`.
 * Ids are lowercase letters and digits (they go into film file names).
 * Each event's city is shown to guests on the start screen.
 */
export const EVENTS = [
  { id: "danang", name: "Da Nang", city: "Da Nang, Vietnam" },
  { id: "georgetown", name: "George Town", city: "George Town, Penang" },
  { id: "zamboanga", name: "DevFest Zamboanga", city: "Zamboanga City" },
  { id: "cebu", name: "DevFest Cebu", city: "Cebu" },
] as const;

export type EventId = (typeof EVENTS)[number]["id"];

export function isEventId(v: unknown): v is EventId {
  return EVENTS.some((e) => e.id === v);
}

export function eventById(id: string): (typeof EVENTS)[number] | undefined {
  return EVENTS.find((e) => e.id === id);
}

/**
 * The event selected when the booth opens, and the gallery's first tab.
 * Set NEXT_PUBLIC_EVENT on the deployment before each event (default: danang).
 */
export const DEFAULT_EVENT: EventId = isEventId(process.env.NEXT_PUBLIC_EVENT) ? process.env.NEXT_PUBLIC_EVENT : "danang";

/**
 * Events taking new films. Set NEXT_PUBLIC_OPEN_EVENTS to a comma-separated list of
 * ids (for example "danang") to close the rest: the booth only offers places from
 * open events, and the film routes turn the others away. Their films stay in the
 * gallery. Unset, or with no known id, every event is open.
 */
export const OPEN_EVENTS: readonly (typeof EVENTS)[number][] = (() => {
  const ids = (process.env.NEXT_PUBLIC_OPEN_EVENTS ?? "").split(",").map((s) => s.trim().toLowerCase());
  const open = EVENTS.filter((e) => ids.includes(e.id));
  return open.length ? open : EVENTS;
})();

export function isOpenEvent(id: string): boolean {
  return OPEN_EVENTS.some((e) => e.id === id);
}

/** The event the booth opens on: the default one if it is open, otherwise the first open one. */
export const BOOTH_EVENT: EventId = isOpenEvent(DEFAULT_EVENT) ? DEFAULT_EVENT : OPEN_EVENTS[0]!.id;

/** Films whose name carries no event were all made in Cebu, before events existed. */
export const UNTAGGED_EVENT: EventId = "cebu";
