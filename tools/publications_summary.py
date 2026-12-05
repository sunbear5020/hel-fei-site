#!/usr/bin/env python3
"""Print a short Markdown summary of data/publications-status.json.

Used by .github/workflows/update-publications.yml for the Actions job summary.
"""

import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STATUS = os.path.join(ROOT, "data", "publications-status.json")

if not os.path.exists(STATUS):
    print("No publications status file was produced.")
    raise SystemExit(0)

with open(STATUS, encoding="utf-8") as fh:
    status = json.load(fh)

print("### Publications update")
print()
print(f"- Updated: {status.get('updated')}")
print(
    f"- Papers on site: {status.get('site_papers')} "
    f"(DOI {status.get('site_papers_with_doi')})"
)
print(f"- Citation rows updated: {status.get('citations_updated')}")
print(f"- Added automatically: {len(status.get('added') or [])}")
print(f"- Candidates for review: {len(status.get('candidates') or [])}")
for item in (status.get("candidates") or [])[:10]:
    title = (item.get("title") or "")[:90]
    print(f"  - {item.get('year')} · `{item.get('doi')}` · {title}")
