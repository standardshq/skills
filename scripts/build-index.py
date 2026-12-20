#!/usr/bin/env python3
"""Writes index.json from the skills' frontmatter. `--check` fails when it is out of date."""
import json
import pathlib
import sys

import yaml

ROOT = pathlib.Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.json"


def entry(skill_file):
    frontmatter = skill_file.read_text(encoding="utf-8").split("---", 2)[1]
    fields = yaml.safe_load(frontmatter)
    return {"name": fields["name"], "description": fields["description"]}


def rendered():
    entries = [entry(path) for path in sorted(ROOT.glob("skills/*/SKILL.md"))]
    return json.dumps(entries, indent=2, ensure_ascii=False) + "\n"


# Ship ordinary files so either method can be installed alone. Keep the
# standalone evaluator as the single source and check both copies in CI.
for filename in ("SKILL.md", "CHARGES.md", "SOLO.md"):
    source = (ROOT / "skills" / "evaluate" / filename).read_text(encoding="utf-8")
    if filename == "SKILL.md":
        source = source.split("---", 2)[2].lstrip()
    for folder in ("default-implement", "default-review"):
        target = ROOT / "skills" / folder / ("evaluate.md" if filename == "SKILL.md" else filename)
        if "--check" in sys.argv:
            if not target.exists() or target.read_text(encoding="utf-8") != source:
                sys.exit(f"{target.name} in {folder} is stale: run python3 scripts/build-index.py")
        else:
            target.write_text(source, encoding="utf-8")


if "--check" in sys.argv:
    if INDEX.read_text(encoding="utf-8") != rendered():
        sys.exit("index.json is out of date: run python3 scripts/build-index.py")
else:
    INDEX.write_text(rendered(), encoding="utf-8")
