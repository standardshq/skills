# Review a pinned revision

Freeze the base and head. Match the request, acceptance criteria, rulings and approved design to the diff. Read unresolved comments, test reports and required checks. Give precedence to current evidence over the author's report. Never judge a revision you authored.

Report source lines separately from test and documentation changes. Use behavior and impact to select review depth. For the first round, use [evaluate.md](evaluate.md) on the complete dossier. For each relevant screen, test the actual interaction and record the result or missing proof. Include failure and empty states. Separate failed checks from absent evidence.

On later rounds, compare the previously judged head with the new one. Check every open finding against the response and inspect the delta for new blockers. Reopen the full review when the requested scope changes. Recheck new feedback even when the head is unchanged.

Return the revision, ranked findings, proof, missing checks and verdict. Before delivery verify that neither the head nor the feedback changed. Keep authorization to comment, fix or merge separate from the verdict. Never start implementation from this skill.
