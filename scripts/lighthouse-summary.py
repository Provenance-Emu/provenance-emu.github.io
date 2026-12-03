#!/usr/bin/env python3
"""Summarise Lighthouse CI results as Markdown.

The LHCI temporary-storage report is a page that builds itself from embedded
JSON in the browser, so an agent fetching it sees only a heading (#180). This
turns the raw LHR JSON into Markdown that the Site Audit can put straight into
an issue body, and that `scripts/lighthouse-local.sh` prints after a local run.

Usage: lighthouse-summary.py RESULTS_DIR OUT_DIR

RESULTS_DIR is an LHCI results directory (`.lighthouseci/`). OUT_DIR receives:
  lighthouse-summary.md          every section, for job summaries and humans
  summary-<category>.md          one section per category, for audit issues
"""
import json
import os
import statistics
import sys

CATEGORIES = ["performance", "accessibility", "best-practices", "seo"]
METRICS = [
    ("first-contentful-paint", "First Contentful Paint"),
    ("largest-contentful-paint", "Largest Contentful Paint"),
    ("total-blocking-time", "Total Blocking Time"),
    ("cumulative-layout-shift", "Cumulative Layout Shift"),
    ("speed-index", "Speed Index"),
]
MAX_AUDITS = 10
MAX_ITEMS = 3


def code(text, limit=160):
    text = " ".join(str(text).split())
    if len(text) > limit:
        text = text[: limit - 1] + "…"
    return "`" + text.replace("`", "'") + "`"


def cell(text):
    return " ".join(str(text).split()).replace("|", "\\|")


def load_runs(results_dir):
    """Return {url: [lhr, ...]} plus the representative LHR for each URL."""
    runs, representative = {}, {}
    manifest_path = os.path.join(results_dir, "manifest.json")
    entries = []
    if os.path.exists(manifest_path):
        with open(manifest_path) as fh:
            entries = json.load(fh)
    if entries:
        for entry in entries:
            path = entry.get("jsonPath", "")
            if not os.path.isabs(path) or not os.path.exists(path):
                path = os.path.join(results_dir, os.path.basename(path))
            if not os.path.exists(path):
                continue
            with open(path) as fh:
                lhr = json.load(fh)
            url = entry.get("url") or lhr.get("requestedUrl", "")
            runs.setdefault(url, []).append(lhr)
            if entry.get("isRepresentativeRun"):
                representative[url] = lhr
    else:
        for name in sorted(os.listdir(results_dir)):
            if name.startswith("lhr-") and name.endswith(".json"):
                with open(os.path.join(results_dir, name)) as fh:
                    lhr = json.load(fh)
                url = lhr.get("requestedUrl") or lhr.get("finalUrl", "")
                runs.setdefault(url, []).append(lhr)
    for url, lhrs in runs.items():
        if url not in representative:
            # No manifest flag: take the run with the median performance score.
            ordered = sorted(lhrs, key=perf_score)
            representative[url] = ordered[len(ordered) // 2]
    return runs, representative


def perf_score(lhr):
    return (lhr.get("categories", {}).get("performance", {}).get("score") or 0) * 100


def score(lhr, category):
    value = lhr.get("categories", {}).get(category, {}).get("score")
    return None if value is None else round(value * 100)


def homepage(urls):
    for url in urls:
        if url.rstrip("/").count("/") == 2:  # scheme://host with no path
            return url
    return sorted(urls)[0]


def lcp_element(lhr):
    audits = lhr.get("audits", {})
    for audit_id in ("largest-contentful-paint-element", "lcp-breakdown-insight", "lcp-discovery-insight"):
        for item in detail_items(audits.get(audit_id, {}).get("details")):
            node = as_node(item)
            if node.get("snippet"):
                return node["snippet"]
    return None


def savings(audit):
    metric_savings = audit.get("metricSavings") or {}
    total = sum(v for k, v in metric_savings.items() if k != "CLS" and isinstance(v, (int, float)))
    total += (metric_savings.get("CLS") or 0) * 1000  # rank CLS alongside ms savings
    details = audit.get("details", {})
    return total or details.get("overallSavingsMs", 0) or 0


def detail_items(details):
    """Flatten an audit's details into row dicts; insights nest tables in lists."""
    items = details.get("items") if isinstance(details, dict) else None
    if not isinstance(items, list):
        return []
    rows = []
    for item in items:
        if not isinstance(item, dict):
            continue
        if item.get("type") in ("table", "opportunity", "list") and "items" in item:
            rows.extend(detail_items(item))
        else:
            rows.append(item)
    return rows


def as_node(item):
    if isinstance(item.get("node"), dict):
        return item["node"]
    return item if item.get("type") == "node" else {}


def offenders(audit):
    lines = []
    for item in detail_items(audit.get("details"))[: MAX_ITEMS * 4]:
        if len(lines) >= MAX_ITEMS:
            break
        node = as_node(item)
        source = item.get("source") if isinstance(item.get("source"), dict) else {}
        label = item.get("url") or source.get("url") or node.get("snippet") or node.get("selector")
        if not label:
            continue
        extra = []
        if item.get("wastedMs"):
            extra.append(f"{round(item['wastedMs'])} ms")
        if item.get("wastedBytes"):
            extra.append(f"{round(item['wastedBytes'] / 1024)} KiB")
        lines.append(f"  - {code(label)}" + (f" ({', '.join(extra)})" if extra else ""))
    return lines


def failing_audits(lhr, category):
    refs = lhr.get("categories", {}).get(category, {}).get("auditRefs", [])
    audits = lhr.get("audits", {})
    failing = []
    for ref in refs:
        audit = audits.get(ref.get("id"), {})
        mode = audit.get("scoreDisplayMode")
        if mode in ("notApplicable", "manual", "informative", "error") and not (
            category == "performance" and savings(audit) > 0
        ):
            continue
        if ref.get("group") == "metrics":
            continue
        audit_score = audit.get("score")
        if audit_score is None and savings(audit) <= 0:
            continue
        if audit_score is not None and audit_score >= 0.9:
            continue
        failing.append((ref, audit))
    if category == "performance":
        failing.sort(key=lambda pair: savings(pair[1]), reverse=True)
    else:
        failing.sort(key=lambda pair: pair[0].get("weight", 0), reverse=True)
    return failing[:MAX_AUDITS]


def category_section(category, url, lhr, runs):
    title = lhr.get("categories", {}).get(category, {}).get("title", category)
    scores = [s for s in (score(l, category) for l in runs) if s is not None]
    spread = f" (runs: {', '.join(str(s) for s in scores)})" if len(scores) > 1 else ""
    lines = [f"### {title}: {score(lhr, category)}/100 in the representative run on {url}{spread}", ""]

    if category == "performance":
        audits = lhr.get("audits", {})
        lines += ["| Metric | Value |", "|---|---|"]
        for audit_id, name in METRICS:
            value = audits.get(audit_id, {}).get("displayValue")
            if value:
                lines.append(f"| {name} | {cell(value)} |")
        element = lcp_element(lhr)
        if element:
            lines += ["", f"LCP element: {code(element, 240)}"]
        lines.append("")

    failing = failing_audits(lhr, category)
    if not failing:
        lines.append("No failing audits in the representative run.")
        return "\n".join(lines) + "\n"

    heading = "Top opportunities and diagnostics" if category == "performance" else "Failing audits"
    lines += [f"**{heading}:**", ""]
    for ref, audit in failing:
        detail = []
        if audit.get("displayValue"):
            detail.append(cell(audit["displayValue"]))
        metric_savings = {k: v for k, v in (audit.get("metricSavings") or {}).items() if v}
        if metric_savings:
            detail.append("saves " + ", ".join(
                f"{k} {v:.3f}" if k == "CLS" else f"{k} {round(v)} ms" for k, v in metric_savings.items()
            ))
        suffix = f" ({'; '.join(detail)})" if detail else ""
        lines.append(f"- **{cell(audit.get('title', ref.get('id')))}** `{ref.get('id')}`{suffix}")
        lines += offenders(audit)
    return "\n".join(lines) + "\n"


def scores_table(runs, representative):
    lines = ["| Page | Performance | Accessibility | Best Practices | SEO |", "|---|:---:|:---:|:---:|:---:|"]
    for url in sorted(representative):
        values = []
        for category in CATEGORIES:
            per_run = [s for s in (score(l, category) for l in runs[url]) if s is not None]
            values.append(str(round(statistics.median(per_run))) if per_run else "–")
        lines.append(f"| {url} | " + " | ".join(values) + " |")
    return "\n".join(lines) + "\n"


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    results_dir, out_dir = sys.argv[1], sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)
    runs, representative = load_runs(results_dir)
    if not representative:
        sys.exit(f"No Lighthouse results found in {results_dir}")

    home = homepage(list(representative))
    table = scores_table(runs, representative)
    sections = {}
    for category in CATEGORIES:
        section = category_section(category, home, representative[home], runs[home])
        sections[category] = section
        with open(os.path.join(out_dir, f"summary-{category}.md"), "w") as fh:
            fh.write(section)

    with open(os.path.join(out_dir, "lighthouse-summary.md"), "w") as fh:
        fh.write("## Lighthouse results (median of runs)\n\n" + table + "\n")
        fh.write("\n".join(sections[c] for c in CATEGORIES))
    with open(os.path.join(out_dir, "lighthouse-summary.md")) as fh:
        print(fh.read())


if __name__ == "__main__":
    main()
