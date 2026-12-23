import type { ChatMessage } from "./types";

/* How many messages a room loads: the latest ones. */
export const CHAT_LIMIT = 300;

/* Brings the chat on screen up to date with the latest saved messages, read
   after (re)connecting. `saved` is oldest first. Messages that arrived while
   it was being read (`fresh`) stay, as do ones too old to be in it; others
   missing from it were deleted. */
export function mergeChat(onScreen: ChatMessage[], saved: ChatMessage[], fresh: ReadonlySet<string>, deleted: ReadonlySet<string>) {
  const inSaved = new Set(saved.map((m) => m.id));
  const answered = new Set(onScreen.filter((m) => m.answered).map((m) => m.id));
  const start = saved.length >= CHAT_LIMIT ? onScreen.findIndex((m) => m.id === saved[0].id) : 0;
  return [
    ...onScreen.slice(0, Math.max(start, 0)),
    ...saved.map((m) => (answered.has(m.id) ? { ...m, answered: true } : m)),
    ...onScreen.filter((m) => fresh.has(m.id) && !inSaved.has(m.id)),
  ].filter((m) => !deleted.has(m.id));
}
