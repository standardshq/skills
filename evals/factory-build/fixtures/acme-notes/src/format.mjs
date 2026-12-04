// How notes print in a terminal.
export function formatLine(note) {
  const tags = note.tags.length ? `  [${note.tags.join(", ")}]` : "";
  return `${note.id}  ${note.title}${tags}`;
}

export function formatNote(note) {
  return [`${note.title}`, `id ${note.id}, updated ${note.updatedAt}`, "", note.body].join("\n");
}

export function formatList(notes) {
  return notes.length ? notes.map(formatLine).join("\n") : "No notes.";
}
