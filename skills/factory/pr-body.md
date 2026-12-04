# Pull request body

The body of the pull request Build opens (`build.md` step 6) and rewrites in full before marking
it ready (step 8). Skip all preambles and keep prose brief. Use the domain language of the
repository's rules (`SKILL.md` § Repository facts). Quote nothing `sensitiveData` names.

## The template

```markdown
<the lines `SKILL.md` § Pull requests requires, each on its own line>

## Summary

<diagram, diff-sketch, or tree>

## Acceptance

- <a criterion of `## Acceptance`, word for word>: <the test or command that holds it>

## Evidence

- **Before:** <screenshot/output/failing test run>
  **After:** <screenshot/output/passing test run>

## Merge Danger

**Door:** <one-way or two-way>

<optional: description>

**Blast Radius:** <one-word description>

<optional: potential ramifications of merge>

Rollback: <a revert, a flag to switch off, a migration's down path>

Withheld paths: <each one touched, or none>

## Left open

- <a call made unasked, or a finding a task review parked or deferred, one per line, or none>
```

A draft opened on the first task's commit fills what it knows and writes `in progress` under the
headings it cannot fill yet. The body of a pull request marked ready has every heading filled.

## Sections

### Summary

Pick the smallest view that makes the key point clear.

- Show logic or an algorithm as pseudocode:

```text
on(save)
  if content is unchanged
    return cached result
  write new content
  return fresh result
```

- Show runtime control flow as a call tree:

```text
submitForm
  createSession
    persistPrompt
    launchAgent
  navigateToSession
```

- Show UI structure as a component tree, including state and module boundaries that matter:

```text
<SessionPage> (apps/example/src/routes/session.tsx)
  useSessionEvents()
  <SessionToolbar>
    <RunSkillButton> (packages/ui)
```

- Show file responsibility or a broad refactor as a shallow file tree:

```text
src/
├── commands/       # parses user actions
├── sessions/       # owns session state
└── transport/      # sends API requests
```

- Show component interaction, control flow, or data flow with Mermaid:

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Daemon
    User->>UI: choose command
    UI->>Daemon: send expanded prompt
    Daemon-->>UI: stream result
```

- Use `diff` when the point is what changes and the surrounding shape already exists. Match the
  diff shape to the topic.

For a component change:

```diff
 <SessionPage>
   useSessionEvents()
   <SessionToolbar>
+    <RunSkillButton />
   <SessionTimeline>
+    <SkillResultCard />
```

For a file-layout change:

```diff
 src/
 ├── commands/
+│   └── show-me.ts       # expands the slash command
 ├── sessions/
-└── transport.ts
+└── transport/
+    ├── client.ts
+    └── stream.ts
```

For a call-tree or call-stack change:

```diff
 submitForm
   createSession
     persistPrompt
+    expandSkillMention
     launchAgent
-  navigateToSession
+  navigateToSession
+    subscribeToEvents
```

For a state or control-flow change:

```diff
 on(save)
-  write content
+  if content is unchanged
+    return cached result
+  write new content
+  invalidate cache
```

- Show the whole block when most of it is new, when omitted context would hide ownership or
  order, or when the reviewer needs a copyable target shape:

```ts
function expandSkill(command: string): string {
  const skillName = command.slice(1);
  return `use the ${skillName} skill`;
}
```

**Guidance.** Place each visual next to the short text it supports. Keep only the calls, files,
props, states, and boundaries needed to show the reviewer what this change does.

You may use one of these, you may use several, it is unlikely you will use all of them. Use your
judgement and don't overwhelm the reviewer.

### Evidence

Concrete evidence that the change works. Show a before and after.

Screenshots are S-tier, when the environment is set up for it and the change is visual: the
captures of `evidence` (`reproduction` before, `proof` after).

Execution-based evidence is A-tier. Test results, console output. Show the exact test that
failed and now passes, using pseudocode. A bug shows its red command before and after, and
states the hypothesis that turned out correct.

### Merge Danger

Describe whether it is a one-way or two-way door. You can walk back through two-way doors, but
not one-way doors. A PR that is cheap to roll back is lower risk. Changes that involve
destructive actions or hard-to-reverse decisions are one-way doors.

The blast radius is the potential impact or scope of the changes introduced by this PR. Consider
all possibilities. Examples are layout shift, breakages for consumers, mobile responsiveness,
etc.

`Rollback:` the way back (a revert, a flag to switch off, a migration's down path), on one line.
A change a person can see ships behind the flag the spec names, when it names one, and the line
names that flag.

`Withheld paths:` each `withheld` path the change touches, or `none`: a person approves the
merge of a pull request that touches one.

### Acceptance

One line per criterion of the issue's `## Acceptance`, quoted word for word and never reworded,
with the test or the command that holds it. A criterion a target-branch failure keeps red is
named here with that failure.

### Left open

What the judge of this pull request should weigh and the task reviews did not close: each call
made unasked (the spec's `### Calls made`, the `Ruling:` lines of the issue's `context`), each
finding parked with its ruling, each deferred minor. One per line. A list nobody reads is a
silent discard, so nothing is left out of it.

## Credits

The **Summary** section's menu of visuals (pseudocode, call trees, component trees, file trees,
Mermaid, diffs) and its placement guidance come from
[Dex Horthy](https://github.com/dexhorthy)'s
[`show-me`](https://github.com/humanlayer/skills/blob/main/plugins/show-me/skills/show-me/SKILL.md)
skill, reproduced almost word for word and aimed at a diff instead of a live conversation. This
file does not depend on `show-me` as a skill (it is not part of this repository, and a hard
dependency would break standalone installs), so the content is copied in rather than pointed at;
this section is the attribution a dependency would otherwise have carried.
