#!/usr/bin/env node
// acme-notes add <title> [body] [--tag <tag>]… | list [--tag <tag>] | search <words…> | show <id> | rm <id>
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { formatList, formatNote } from "./format.mjs";
import { byTag, search } from "./search.mjs";
import { defaultPath, openStore } from "./store.mjs";

export function run(argv, store) {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { tag: { type: "string", multiple: true } },
  });
  const [command, ...rest] = positionals;
  switch (command) {
    case "add": {
      const note = store.add({ title: rest[0], body: rest[1], tags: values.tag ?? [] });
      return `Added ${note.id}`;
    }
    case "list": {
      const notes = store.list();
      return formatList(values.tag ? values.tag.reduce(byTag, notes) : notes);
    }
    case "search":
      return formatList(search(store.list(), rest.join(" ")));
    case "show":
      return formatNote(store.get(rest[0]));
    case "rm":
      return `Removed ${store.remove(rest[0]).id}`;
    default:
      throw new Error("usage: acme-notes add|list|search|show|rm");
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(run(process.argv.slice(2), openStore(defaultPath())));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
