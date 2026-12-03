#!/usr/bin/env python3
"""Replace only the 174 standalone prompt credit headings in the Test JSON.

The file is intentionally edited in small Git commits to avoid sending its
4.8 MB contents through the GitHub Contents API.
"""
# Batched rewrite is run by the Test-only Pages workflow.
# Re-run after synchronizing main to avoid stale-checkout push rejection.
import json
import subprocess
from pathlib import Path

TARGET = Path("test/niche-prompts-full.json")
OLD = b"# UMMI Chaudhary\\n"
NEW = b"# Powered by USP Marketplace\\n"
BATCH_SIZE = 25


def git(*args):
    subprocess.run(["git", *args], check=True)


def main():
    original = TARGET.read_bytes()
    expected_count = original.count(OLD)
    if expected_count != 174:
        raise SystemExit(f"Expected 174 prompt credit headings; found {expected_count}")

    expected = original.replace(OLD, NEW)
    working = original
    batches = (expected_count + BATCH_SIZE - 1) // BATCH_SIZE

    for batch_number in range(1, batches + 1):
        count = min(BATCH_SIZE, working.count(OLD))
        if count <= 0:
            break
        working = working.replace(OLD, NEW, count)
        TARGET.write_bytes(working)
        git("add", str(TARGET))
        git("commit", "-m", f"Replace prompt credit headings batch {batch_number}/{batches} ({count})")

    if working != expected:
        raise SystemExit("Final bytes differ from the exact expected heading-only replacement")

    parsed = json.loads(working.decode("utf-8"))
    prompts = parsed.get("prompts")
    if not isinstance(prompts, list) or len(prompts) != 1144:
        raise SystemExit("Prompt count changed or JSON structure is invalid")

    replaced_prompts = sum(
        isinstance(item, dict)
        and isinstance(item.get("prompt"), str)
        and item["prompt"].startswith("# Powered by USP Marketplace\n")
        for item in prompts
    )
    if replaced_prompts != 174:
        raise SystemExit(f"Expected 174 replaced prompt texts; found {replaced_prompts}")
    if working.count(OLD) != 0 or working.count(b"UMMI Chaudhary") != 1:
        raise SystemExit("Old heading or metadata integrity check failed")
    if parsed.get("meta", {}).get("name_rule") != "Umair TikTok Wala / Umair -> UMMI Chaudhary (applied)":
        raise SystemExit("Metadata name_rule was changed")

    print(
        f"PASS: {replaced_prompts} prompt headings replaced in {batches} commits; "
        f"{len(prompts)} prompts retained; metadata match preserved."
    )


if __name__ == "__main__":
    main()
