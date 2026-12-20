# Standards skills

The official skills of [Standards](https://standards.new), in the [Agent Skills](https://agentskills.io) format. Each skill is a folder at `skills/<name>/`, holding a `SKILL.md` and the files it uses.

## Software Factory

The bundle installs `default-intake`, `default-triage`, `default-implement` and `default-review`. Routine prompts handle Standards records, decisions, permissions and handoffs.

For each step, the routine uses the skill selected in the workspace first. With no selection, it checks the trusted repository instructions and files. Only when neither defines a method does it read the corresponding default. Each folder contains its own references. Implementation and review read their local `evaluate.md` for a spec or pull request. Neither needs another installed skill.

See [the catalogue](index.json) for all available skills.

## Adding a skill to a workspace

In Standards, open the skills list and choose **Browse**. From the command line:

```bash
standards skills add standardshq/skills@<name>
```

Any tool that reads the Agent Skills format can use these folders as they are.

## How a version is published

`main` takes reviewed pull requests. The `stable` tag is what workspaces follow: moving it publishes, and moving it back rolls back. A workspace that left a skill untouched receives the new version within a day; a skill it modified is never overwritten.

Only organization admins can move `stable`, and it must stay an ancestor of `main`.

## Contributing

1. Add `skills/<name>/SKILL.md`. Its `name` equals the folder's.
2. Run `python3 scripts/build-index.py` to refresh `index.json` and copy the evaluator into both standalone methods. Edit the evaluator in `skills/evaluate`. The index check also detects stale copies.
3. Open a pull request. CI validates each skill with `skills-ref` and checks the index.

## License

MIT
