#!/usr/bin/env python3
"""Summarise one pass by split: usage `report.py <variant> [--failures]`."""
import collections, json, sys
variant = sys.argv[1]
state = json.load(open("runs/agents/_state.json"))
rows = {json.loads(l)["prompt_id"]: json.loads(l) for l in open(f"runs/agents/{variant}/results.jsonl") if l.strip()}
for split in ("train_ids", "val_ids", "test_ids"):
    got = [rows[i] for i in state[split] if i in rows]
    if not got: continue
    mean = lambda m: sum(r["grade"][m] for r in got) / len(got)
    print(f"{split[:-4]:6} n={len(got):2}  score {mean('score'):.3f}  mechanical {mean('mechanical'):.2f}  style {mean('style'):.2f}  fidelity {mean('fidelity'):.2f}")
if "--failures" in sys.argv:
    style, mech, facts = collections.Counter(), collections.Counter(), []
    for i in state["train_ids"]:
        r = rows[i]
        for rule, v in json.loads(r["explanation"]["style"]).items():
            if v["verdict"] == "no": style[rule] += 1
        for check in json.loads(r["explanation"]["mechanical"]): mech[check] += 1
        missed = [f["index"] for f in json.loads(r["explanation"]["fidelity"]) if f["verdict"] != "yes"]
        if missed: facts.append((i, missed))
    print("train style failures:", style.most_common())
    print("train mechanical failures:", mech.most_common())
    print("train facts missed:", facts)
