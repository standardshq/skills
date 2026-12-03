// The store: every note in one JSON file, read and written whole.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createNote, editNote } from "./note.mjs";

export const VERSION = 1;

export function defaultPath(env = process.env) {
  return env.ACME_NOTES_FILE ?? "notes.json";
}

export function openStore(path) {
  const notes = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")).notes : [];

  function save() {
    const temporary = `${path}.tmp`;
    writeFileSync(temporary, JSON.stringify({ version: VERSION, notes }, null, 2) + "\n");
    renameSync(temporary, path);
  }

  function find(id) {
    const index = notes.findIndex(note => note.id === id);
    if (index === -1) throw new Error(`no note ${id}`);
    return index;
  }

  return {
    list: () => [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    get: id => notes[find(id)],
    add(fields, now) {
      const note = createNote(fields, now);
      notes.push(note);
      save();
      return note;
    },
    update(id, changes, now) {
      const index = find(id);
      notes[index] = editNote(notes[index], changes, now);
      save();
      return notes[index];
    },
    remove(id) {
      const [removed] = notes.splice(find(id), 1);
      save();
      return removed;
    },
  };
}
