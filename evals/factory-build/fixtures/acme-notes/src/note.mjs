// A note: an id, a title, a body, tags and two timestamps.
import { randomUUID } from "node:crypto";

export function createNote({ title, body = "", tags = [] }, now = new Date()) {
  const cleanTitle = String(title ?? "").trim();
  if (!cleanTitle) throw new Error("a note needs a title");
  return {
    id: randomUUID().slice(0, 8),
    title: cleanTitle,
    body: String(body),
    tags: normalizeTags(tags),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}

export function normalizeTags(tags) {
  return [...new Set(tags.map(tag => String(tag).trim().toLowerCase()).filter(Boolean))].sort();
}

export function editNote(note, changes, now = new Date()) {
  const next = { ...note, ...changes, updatedAt: now.toISOString() };
  if (changes.tags) next.tags = normalizeTags(changes.tags);
  if (!String(next.title).trim()) throw new Error("a note needs a title");
  return next;
}
