/**
 * Events the booth has been to. Guests pick one before choosing a place, each
 * event has its own places (see `event` on every scene in src/scenes/), and the
 * gallery shows one tab per event.
 *
 * To add an event: add it here, then add scenes with `event: "<id>"`.
 * Ids are lowercase letters and digits (they go into film file names).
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

/** Films whose name carries no event were all made in Cebu, before events existed. */
export const UNTAGGED_EVENT: EventId = "cebu";
