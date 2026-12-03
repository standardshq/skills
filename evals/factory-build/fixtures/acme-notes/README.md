# acme-notes

Plain notes kept in one JSON file, from the command line. No dependency.

```bash
node src/cli.mjs add "Groceries" "eggs, flour" --tag home
node src/cli.mjs list
node src/cli.mjs search flour
node src/cli.mjs show <id>
node src/cli.mjs rm <id>
```

Notes live in `notes.json` in the current folder, or in the file `ACME_NOTES_FILE` names.
