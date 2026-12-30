# Plan

Write implementation plans for an engineer who has not seen this codebase or this spec. Assume
they write idiomatic code in the project's language once they know the exact interface and the
exact test, and that they will make a reasonable choice wherever the plan leaves one open. What
they cannot know is what you decided: which files, which names and signatures, which values from
the spec, which tests prove each task. Document those. Give them the whole plan as bite-sized
tasks. DRY. YAGNI. TDD. Frequent commits.

`build.md` step 5 runs this file, on the branch step 2 checked out. The plan is saved under
`## Plan` of the issue `body`, every other section written back word for word. It argues from
`## Spec` of the same issue, and its assertions come from `## Acceptance`.

## Scope check

If the spec covers multiple independent subsystems, order the plan one subsystem after the
other: the issue stays one issue, and each subsystem's tasks should produce working, testable
software on their own.

## File structure

Before defining tasks, map out which files will be created or modified and what each one is
responsible for. This is where decomposition decisions get locked in.

- Design units with clear boundaries and well-defined interfaces. Each file should have one clear
  responsibility.
- You reason best about code you can hold in context at once, and your edits are more reliable
  when files are focused. Prefer smaller, focused files over large ones that do too much.
- Files that change together should live together. Split by responsibility, not by technical
  layer.
- In existing codebases, follow established patterns. If the codebase uses large files, do not
  unilaterally restructure; but if a file you are modifying has grown unwieldy, including a split
  in the plan is reasonable.

This structure informs the task decomposition. Each task should produce self-contained changes
that make sense independently. A task's **Files** lines each name one path, read in the
repository: a family of files ("every caller of", "each test double") is searched for now and
written as its paths, one line each.

## Task right-sizing

A task is the smallest unit that carries its own test cycle and is worth a fresh reviewer's gate.
When drawing task boundaries: fold setup, configuration, scaffolding, and documentation steps
into the task whose deliverable needs them; split only where a reviewer could meaningfully reject
one task while approving its neighbor. Each task ends with an independently testable deliverable.

## Step granularity

**Each step is one action with a checkable result:**

- "Write the failing test": step
- "Run it to make sure it fails": step
- "Implement the minimal code to make the test pass": step
- "Run the tests and make sure they pass": step
- "Commit": step

## Assertions come from acceptance

`## Acceptance` was written before this run, by another one, and is the oracle the change is
judged on. The plan turns it into tests and never rewrites it:

- Every criterion of `## Acceptance` is asserted by a test step of a named task, as code, with
  the criterion's exact value in it. A criterion a command proves ("the suite passes") is a
  verification step with the command and the output that means it passed.
- Each task names the criteria it carries, quoted word for word, on its **Acceptance** line. A
  task that carries none says which part of the spec its tests pin instead.
- Every task holds a test step whose assertions are code: the assertion lines themselves, as the
  test file will hold them, in a fenced block. A sentence that tells what a case does or expects
  is not one, however exact its values; cases that share a shape are the rows of one
  table-driven test. A task with nothing to assert belongs inside the task whose deliverable
  needs it.
- Once the plan is saved, its assertions are **frozen**: the code changes to meet them. The
  implementer never edits an assertion: it reports the one that does not fit. An assertion that
  contradicts the criterion it quotes is corrected by the controller of `tasks.md`, to that
  criterion's exact value, with a `Ruling:` line in `context` that quotes the criterion. A
  criterion the code cannot meet as it is written is stuck work (`build.md` § Stopping mid-way).

## Plan header

**Every plan starts with this header**, right under the `## Plan` heading of the issue. The plan
sits inside the issue, so its own headings start at `###`:

```markdown
**Goal:** [One sentence describing what this builds]

**Architecture:** [2-3 sentences about approach]

**Tech stack:** [Key technologies/libraries]

**Spec:** `## Spec` of this issue [the plan argues from the spec, so the spec travels with it;
whoever executes the plan reads both]

Steps use checkbox (`- [ ]`) syntax for tracking: a task is ticked when every box under its
heading is.

### Global constraints

[The spec's project-wide requirements (version floors, dependency limits, naming and copy rules,
platform requirements), one line each, with exact values copied verbatim from the spec. Every
task's requirements implicitly include this section.]

### Review focus

[The five input classes or failure modes the spec implies but no task's tests exercise that are
most likely to bite a person using this software, one line each, naming the input or condition
and the behavior a reasonable person would expect, most likely first. The spec is a vision
document: it says what the software must do, not everything it will meet, and its silence on an
input is not permission for that input to break the program. Write the list here, once, with the
spec in front of you. Then, for each line, add the test that pins it to the task that owns the
code, in that task's own step style.]

---
```

## Task structure

````markdown
### Task N: [Component Name]

**Files:**
- Create: `exact/path/to/file.py`
- Modify: `exact/path/to/existing.py:123-145`
- Test: `tests/exact/path/to/test.py`

**Acceptance:** [the criteria of `## Acceptance` this task's tests assert, quoted word for word]

**Interfaces:**
- Consumes: [what this task uses from earlier tasks: exact signatures]
- Produces: [what later tasks rely on: exact function names, parameter
  and return types. A task's implementer sees only their own task; this
  block is how they learn the names and types neighboring tasks use.]

- [ ] **Step 1: Write the failing test**

```python
def test_specific_behavior():
    result = function(input)
    assert result == expected
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pytest tests/path/test.py::test_name -v`
Expected: FAIL with "function not defined"

- [ ] **Step 3: Implement `function(input: InputType) -> ResultType` in `exact/path/to/file.py`**

One line on the approach when the signature and the test leave a choice
(which library call, which data structure); a code block only for an
algorithm they do not determine.

- [ ] **Step 4: Run test to verify it passes**

Run: `pytest tests/path/test.py::test_name -v`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add tests/path/test.py src/path/file.py
git commit -m "feat: add specific feature"
```
````

## What a step contains

A step is done when the implementer can write exactly one reasonable thing from it. That is the
whole requirement: unambiguous, not complete. Each kind of step carries what makes it unambiguous
and nothing more:

- **A test step:** the test's name and its assertions, as code, with the exact values of
  `## Acceptance` and the spec in them.
- **A code step:** the exact signature (name, parameters, return type), the file it lives in, and
  the specific values the spec pins. The implementer writes the body. A body appears only for an
  algorithm the signature and tests do not determine, or for exact copy the spec fixes.
- **A verification step:** the command to run and the output that means it passed.
- **A reference to another task:** that task's Interfaces block says what to use; the plan does
  not repeat that task's code.

A plan is the set of decisions the implementer cannot make alone. A plan longer than the code it
describes has written the code instead. Lines that decide nothing ("TBD", "handle edge cases",
"add appropriate validation", "write tests for the above", a type or function no task defines)
are the opposite failure, and the self-review catches both.

## Self-review

After writing the complete plan, look at the spec with fresh eyes and check the plan against it.
This is a checklist you run yourself, not a subagent dispatch.

**1. Spec coverage:** Skim each section and requirement in the spec. Can you point to a task that
implements it? List any gaps.

**2. Acceptance coverage:** Take each criterion of `## Acceptance` in turn. Which task's test
asserts it, with its exact value? A criterion with no test gets one in the task that owns the
code. Then take each task in turn: a test step that holds no assertion line gets
them written.

**3. Step scan:** Every step must let the implementer write exactly one reasonable thing, and no
step may carry more than that: a line that decides nothing is a gap, a function body the
signature and tests already determine is a transcript. Fix both.

**4. Type consistency:** Do the types, method signatures, and property names you used in later
tasks match what you defined in earlier tasks? A function called `clearLayers()` in Task 3 but
`clearFullLayers()` in Task 7 is a bug.

**5. Review focus:** For each input class or failure mode the spec implies, is there a task whose
tests exercise it? The five uncovered ones most likely to bite a person go in the Review focus
section, and each line there gets its test added to the owning task. An empty section means you
checked and found none, not that you skipped the check.

**6. Proportion:** Compare the plan's length to the spec's. A plan several times longer than the
spec it implements is a transcript of the program, not a plan. If code blocks are most of the
document, replace bodies with signatures, test names and assertions, and check that each step is
still unambiguous.

If you find issues, fix them inline. No need to re-review: just fix and move on. If you find a
spec requirement with no task, add the task.

*Done when* the re-read `## Plan` opens on the header, every task has its files, its acceptance
line, its interfaces and its steps as boxes, every criterion of `## Acceptance` is quoted by a
task whose test asserts it, and the six checks found nothing left to fix.
