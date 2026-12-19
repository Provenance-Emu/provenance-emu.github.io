"""Emit homepage scores only after LHCI has evaluated every configured category."""
import json
import sys
from pathlib import Path


def scores(results):
    home = [r for r in results if r.get("url", "").rstrip("/") == "https://provenance-emu.com"
            and r.get("auditId") == "categories" and r.get("name") == "minScore"]
    output = {}
    for category in ("performance", "accessibility", "best-practices", "seo"):
        matches = [r for r in home if r.get("auditProperty") == category]
        if len(matches) != 1:
            raise ValueError(f"Expected one homepage assertion for {category}")
        values = matches[0].get("values") or []
        if len(values) != 3 or any(type(v) not in (int, float) or not 0 <= v <= 1 for v in values):
            raise ValueError(f"Expected three valid homepage scores for {category}")
        output[category.replace("-", "_")] = round(sorted(values)[1] * 100)
    return output


if __name__ == "__main__":
    try:
        result = scores(json.loads(Path(sys.argv[1]).read_text()))
    except (OSError, ValueError, TypeError, AttributeError) as error:
        sys.exit(f"::error::Lighthouse assertions incomplete: {error}")
    for name, value in result.items():
        print(f"{name}={value}")
