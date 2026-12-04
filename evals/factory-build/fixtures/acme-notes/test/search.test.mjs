import assert from "node:assert/strict";
import { test } from "node:test";
import { byTag, search } from "../src/search.mjs";

const notes = [
  { id: "1", title: "Groceries", body: "eggs and flour", tags: ["home"] },
  { id: "2", title: "Standup", body: "flour supplier call", tags: ["work"] },
];

test("search needs every word, in any field, whatever the case", () => {
  assert.deepEqual(search(notes, "FLOUR eggs").map(note => note.id), ["1"]);
  assert.deepEqual(search(notes, "flour").map(note => note.id), ["1", "2"]);
  assert.deepEqual(search(notes, "   "), []);
});

test("byTag matches a tag whatever its case", () => {
  assert.deepEqual(byTag(notes, " Work ").map(note => note.id), ["2"]);
});
