import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openStore } from "../src/store.mjs";

const file = () => join(mkdtempSync(join(tmpdir(), "acme-notes-")), "notes.json");

test("a note added is on disk and reads back after reopening", () => {
  const path = file();
  const note = openStore(path).add({ title: "Groceries", body: "eggs" });
  assert.equal(JSON.parse(readFileSync(path, "utf8")).version, 1);
  assert.equal(openStore(path).get(note.id).body, "eggs");
});

test("list puts the most recently updated note first", () => {
  const store = openStore(file());
  store.add({ title: "old" }, new Date("2026-01-01T00:00:00Z"));
  store.add({ title: "new" }, new Date("2026-01-02T00:00:00Z"));
  assert.deepEqual(store.list().map(note => note.title), ["new", "old"]);
});

test("remove deletes the note for good", () => {
  const path = file();
  const note = openStore(path).add({ title: "gone" });
  openStore(path).remove(note.id);
  assert.throws(() => openStore(path).get(note.id), /no note/);
});
