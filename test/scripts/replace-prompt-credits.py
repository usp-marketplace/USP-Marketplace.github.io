#!/usr/bin/env python3
"""Add the USP credit heading to only the 970 Prompt Book prompt texts.

The 1,144-record JSON is rewritten in small Git commits so its large blob is
not sent through the GitHub Contents API. The 174 already-credited MASTER
PROMPT texts and all metadata are checked and preserved.
"""
import copy
import json
import subprocess
from pathlib import Path

TARGET = Path("test/niche-prompts-full.json")
HEADING = "# Powered by USP Marketplace"
BATCH_SIZE = 25
EXPECTED_TOTAL = 1144
EXPECTED_EXISTING = 174
EXPECTED_TO_ADD = 970


def git(*args):
    subprocess.run(["git", *args], check=True)


def encode(data):
    return (json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n").encode("utf-8")


def main():
    original_bytes = TARGET.read_bytes()
    original = json.loads(original_bytes.decode("utf-8"))
    prompts = original.get("prompts")
    if not isinstance(prompts, list) or len(prompts) != EXPECTED_TOTAL:
        raise SystemExit(f"Expected exactly {EXPECTED_TOTAL} prompt records")

    existing = []
    missing = []
    for index, item in enumerate(prompts):
        if not isinstance(item, dict) or not isinstance(item.get("prompt"), str):
            raise SystemExit(f"Invalid prompt record at index {index}")
        if item["prompt"].startswith(HEADING + "\n"):
            existing.append(index)
        else:
            missing.append(index)

    if len(existing) != EXPECTED_EXISTING:
        raise SystemExit(f"Expected {EXPECTED_EXISTING} already-credited MASTER PROMPTs; found {len(existing)}")
    if len(missing) != EXPECTED_TO_ADD:
        raise SystemExit(f"Expected {EXPECTED_TO_ADD} uncredited Prompt Book prompts; found {len(missing)}")

    expected = copy.deepcopy(original)
    for index in missing:
        expected["prompts"][index]["prompt"] = HEADING + "\n" + expected["prompts"][index]["prompt"]

    # The 20 Unexpected Luxury Life topics live in a separate file and are
    # intentionally never opened or modified by this script.
    working = copy.deepcopy(original)
    batches = (len(missing) + BATCH_SIZE - 1) // BATCH_SIZE
    for batch_number in range(batches):
        batch = missing[batch_number * BATCH_SIZE:(batch_number + 1) * BATCH_SIZE]
        for index in batch:
            working["prompts"][index]["prompt"] = HEADING + "\n" + working["prompts"][index]["prompt"]
        TARGET.write_bytes(encode(working))
        git("add", str(TARGET))
        git("commit", "-m", f"Add USP credit to Prompt Book batch {batch_number + 1}/{batches} ({len(batch)})")

    final_bytes = TARGET.read_bytes()
    final = json.loads(final_bytes.decode("utf-8"))
    if final != expected:
        raise SystemExit("Final JSON differs beyond the 970 requested prompt-text prefixes")
    if final.get("meta") != original.get("meta"):
        raise SystemExit("Prompt metadata changed")
    if len(final.get("prompts", [])) != EXPECTED_TOTAL:
        raise SystemExit("Prompt count changed")
    credited = sum(
        item["prompt"].startswith(HEADING + "\n")
        for item in final["prompts"]
    )
    if credited != EXPECTED_TOTAL:
        raise SystemExit(f"Expected all {EXPECTED_TOTAL} prompts to have one heading; found {credited}")

    print(
        f"PASS: added heading to {len(missing)} Prompt Book prompts in {batches} small commits; "
        f"preserved {len(existing)} existing MASTER PROMPTs, all metadata, and {EXPECTED_TOTAL} records."
    )


if __name__ == "__main__":
    main()
