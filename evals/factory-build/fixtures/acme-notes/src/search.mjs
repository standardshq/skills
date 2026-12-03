// Search: every word of the query must appear in the title, the body or a tag.
export function search(notes, query) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return notes.filter(note => {
    const text = [note.title, note.body, ...note.tags].join(" ").toLowerCase();
    return words.every(word => text.includes(word));
  });
}

export function byTag(notes, tag) {
  const wanted = tag.trim().toLowerCase();
  return notes.filter(note => note.tags.includes(wanted));
}
