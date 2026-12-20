---
name: evaluate
description: Review a pull request, branch or spec with independent parallel jurors selected by impact, then return one evidence-backed verdict.
---

# Evaluate

Return one independent, ranked verdict. Do not write code, push, approve, merge, open issues or change the target. For a revision answering an earlier verdict go directly to section 3, unless scope or base changed materially.

## 1. Freeze the target once

Read applicable repository rules and any designated review adapter (including docs/agents/review.md when present). Pin the PR head and base, the branch head and merge base, or the spec revision and the trusted code revision. Include acceptance criteria, decisions, approved design, prior human feedback and required checks. A changed head invalidates the verdict.

Prepare one read-only dossier with the diff or spec, affected callers, relevant contracts and exact tests. Identify risk triggers from behavior and the paths it reaches, including unchanged dependencies. For a spec inspect the proposed behavior. Share a safe file path where available, otherwise send the necessary excerpts. Never forward secrets. Each juror may inspect relevant code beyond the map. Do not have every juror fetch the whole PR or rerun the same checks.

Measure code at the frozen head against its merge base. Inspect the complete zero-context diff with rename detection. Count added and deleted executable or declarative source lines, including SQL and operational scripts. Count a file only if it contributes such a line. Exclude blank and comment-only lines, documentation, examples in prose, changelogs, changesets, generated output, snapshots, fixtures, lockfiles, assets and pure moves. Report tests separately. Never use GitHub's aggregate additions, deletions or file count as code volume. For mixed files count only executable changes. If uncertain, report the size as unknown.

Inspect excluded files for risk even when they contribute zero code lines. Prompts, agent instructions, permissions, workflow changes, dependencies, migrations, removed tests and published contracts can alter behavior. Report the reason for review depth independently of size.

## 2. Select the jury

For prose-only or mechanical changes with no behavior, contract, instruction or risk change, use one independent reader to verify accuracy, references and scope. Stop there unless a real risk appears. For other changes select the groups below. Line count alone never activates a specialist.

Deepen only the affected paths. For authority or data boundaries trace a crossing and a denied case. For irreversible writes or migrations verify failure and rollback. For shared state reproduce a competing operation or retry. For a hot path check the bound at realistic scale. Require evidence before clearing these risks even for one changed line. A broad review needs multiple independent risks, not a large diff.

| Juror | Sections of CHARGES.md | When |
| --- | --- | --- |
| Coverage | omission, proof | Always. Include proof for behavior changes, changed tests and testable spec claims. |
| Design | coherence, dry | Always. Check duplication only for added logic or interfaces. Check API compatibility only when the change makes an external contract or version assumption. |
| Safety | blast-radius, surface | Access, visibility, tenant or data boundaries, migrations, rollback, secrets, input handling, external integrations, execution or effects on stored data. |
| Execution | concurrency, performance | Shared mutable state, overlapping actions, jobs, retries, caches, queries, loops, hot paths, new dependencies or rendering costs. Run only the triggered sections. |
| Experience | experience | Visible behavior, components, styles, UI state, locale, accessibility or design changes. |

When impact is unclear, include the relevant juror. A UI change can require Safety. Missing evidence is never proof of safety. Record triggered groups and reasons for exclusions. Do not dispatch a juror for taste, abstract elegance or a general upstream survey.

## 3. Dispatch in parallel

For the first round, issue one independent read-only subagent call per selected juror in the same batch, before waiting for any result. Never spawn one agent per section. Use fresh contexts, independent of the author. Pass the pinned dossier, assigned sections and the brief in [SOLO.md](SOLO.md). Supply only the shared evidence rules and assigned sections of [CHARGES.md](CHARGES.md). No nested dispatch. When capacity is limited, keep the available slots busy until each selected group returns. Never treat a missing, failed or partial review as a clean one.

For a response to a previous verdict, dispatch a single independent reviewer with the previous findings, responses and exact delta. Use the later-round brief. Reopen the full jury only for a material change in scope, base or risk. Do not issue both reviews for the same revision.

If the host cannot dispatch, an independent reader may run the selected checks locally and report the limitation. An author without an independent reviewer must withhold go.

## 4. Consolidate

Check each finding against its evidence. Collapse duplicates by cause and affected behavior, retain the strongest supported severity and provenance. One substantiated finding suffices. Reject unsupported opinions and cosmetic preferences. Report material findings first with location, trigger, impact, proof and the smallest correction. Record only actionable advisory notes. List the revision, checks run, missing evidence and unreturned groups. Preserve required human reviews and CI gates. No go while an applicable review is missing, a required check fails, or a blocking or to fix finding is unresolved. The calling routine owns all subsequent actions.
