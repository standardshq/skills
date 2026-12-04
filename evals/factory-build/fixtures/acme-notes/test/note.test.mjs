import assert from "node:assert/strict";
import { test } from "node:test";
import { createNote, editNote } from "../src/note.mjs";

const now = new Date("2026-01-05T10:00:00Z");

test("createNote trims the title and normalizes the tags", () => {
  const note = createNote({ title: "  Groceries ", tags: ["Home", "home", " errands "] }, now);
  assert.equal(note.title, "Groceries");
  assert.deepEqual(note.tags, ["errands", "home"]);
  assert.equal(note.createdAt, "2026-01-05T10:00:00.000Z");
});

test("createNote refuses a note without a title", () => {
  assert.throws(() => createNote({ title: "   " }, now), /needs a title/);
});

test("editNote moves updatedAt and keeps createdAt", () => {
  const later = new Date("2026-01-06T09:00:00Z");
  const edited = editNote(createNote({ title: "A" }, now), { body: "b" }, later);
  assert.equal(edited.createdAt, "2026-01-05T10:00:00.000Z");
  assert.equal(edited.updatedAt, "2026-01-06T09:00:00.000Z");
});
