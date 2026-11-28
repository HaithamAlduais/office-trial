// One piece of feedback, and how it moves. Who may move it is decided in lib/rules.ts, by the routes alone.
import { randomUUID } from "node:crypto";
import type { Person } from "./people.ts";

export type State = "new" | "accepted" | "closed";
export const STATES: readonly State[] = ["new", "accepted", "closed"];

/** The screens a sender may name. Their names in both languages are in lib/words.ts («screen_<id>»). */
export const SCREENS = ["send", "inbox", "item", "sign-in", "design", "other"] as const;
export type Screen = (typeof SCREENS)[number];

export const WHAT_MAX = 2000;
export const CONTACT_MAX = 200;

export type Step = { state: State; by: string; at: string };

export type Feedback = {
  id: string;
  what: string;
  screen: Screen;
  contact: string | null;
  state: State;
  at: string;
  by: string | null;
  history: Step[];
};

export const ID = /^[a-z0-9-]{1,64}$/;

/** A new piece of feedback from a request's body, or the reason it is not one. */
export function feedbackFrom(body: Record<string, unknown> | null, who: Person | null): Feedback | { problem: string } {
  if (!body) return { problem: "body" };
  const what = typeof body.what === "string" ? body.what.trim() : "";
  if (!what || what.length > WHAT_MAX) return { problem: "what" };
  const screen = SCREENS.find((s) => s === body.screen);
  if (!screen) return { problem: "screen" };
  const contact = typeof body.contact === "string" ? body.contact.trim() : "";
  if (contact.length > CONTACT_MAX) return { problem: "contact" };
  const at = new Date().toISOString();
  return { id: randomUUID(), what, screen, contact: contact || null, state: "new", at, by: who?.id ?? null, history: [] };
}

/** The item moved to a state by a person: itself, unchanged, when it is in that state already. */
export function moved(item: Feedback, to: State, by: Person): Feedback {
  if (item.state === to) return item;
  return { ...item, state: to, history: [...item.history, { state: to, by: by.id, at: new Date().toISOString() }] };
}
