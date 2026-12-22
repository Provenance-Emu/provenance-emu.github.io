"""Validate the published tree before deployment. Only notify after live proof."""
import hashlib
import json
from pathlib import Path
import re
import sys
import time
import xml.etree.ElementTree as ET
from urllib.parse import unquote, urlsplit
from urllib.request import Request, urlopen

HOST = "provenance-emu.com"
BASE = "https://" + HOST + "/"
KEY = "a2c1e7b3643fc2d2414fb05f3a562da5"
STATE = Path(".indexnow/state.json")
MANIFEST = Path("indexnow-pages.json")
NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"


def urls(data):
    tree = ET.fromstring(data)
    if tree.tag != NS + "urlset" or not 1 <= len(tree) <= 50000:
        raise ValueError("Expected 1 to 50000 sitemap entries")
    seen = set()
    for entry in tree:
        url = entry.findtext(NS + "loc", "")
        path = unquote(urlsplit(url).path)
        if (entry.tag != NS + "url" or len(entry.findall(NS + "loc")) != 1
                or not url.startswith(BASE) or url in seen or "#" in url or "?" in url
                or ".." in path.split("/") or "//" in path or "\\" in path
                or any(c.isspace() for c in url)):
            raise ValueError("Invalid, foreign or duplicate sitemap entry: " + url)
        seen.add(url)
    if BASE not in seen:
        raise ValueError("Missing canonical homepage")
    return sorted(seen)


def identity(pages):
    return hashlib.sha256(json.dumps(pages, sort_keys=True).encode()).hexdigest()


def build(root):
    pages = {}
    for url in urls((root / "sitemap.xml").read_bytes()):
        path = root / unquote(url[len(BASE):])
        if path.is_dir():
            path /= "index.html"
        elif not path.exists() and not path.suffix:
            path = path.with_suffix(".html")
        if not path.is_file() or not path.resolve().is_relative_to(root.resolve()) or not path.stat().st_size:
            raise ValueError("Missing or empty page: " + url)
        # Cloudflare rewrites HTML. Verify a per-page revision instead of
        # comparing the response bytes with the untransformed Pages output.
        html = re.sub(rb'<meta name="indexnow-revision" content="[a-f0-9]{64}">', b"", path.read_bytes())
        if b"</head>" not in html:
            raise ValueError("Missing HTML head: " + url)
        pages[url] = hashlib.sha256(html).hexdigest()
        tag = f'<meta name="indexnow-revision" content="{pages[url]}">'.encode()
        path.write_bytes(html.replace(b"</head>", tag + b"</head>", 1))
    print("Validated", len(pages), "pages")
    (root / (KEY + ".txt")).write_text(KEY + "\n")
    (root / "indexnow-version.txt").write_text(identity(pages))
    MANIFEST.write_text(json.dumps(pages, sort_keys=True))


def live(name):
    with urlopen(Request(BASE + name, headers={"User-Agent": "SitePublishCheck/1.0"}), timeout=30) as res:
        if res.url != BASE + name:
            raise ValueError("Unexpected redirect: " + res.url)
        return res.read()


def notify():
    current = json.loads(MANIFEST.read_text())
    prior = json.loads(STATE.read_text()) if STATE.exists() else {}
    changed = sorted(url for url in current.keys() | prior.keys()
                     if current.get(url) != prior.get(url) and url.startswith(BASE))
    print("Changed URLs:", len(changed))
    if not changed:
        return
    for attempt in range(12):
        try:
            if (live(KEY + ".txt").decode().strip() == KEY
                    and live("indexnow-version.txt").decode().strip() == identity(current)
                    and urls(live("sitemap.xml")) == sorted(current)):
                break
        except (OSError, ValueError, ET.ParseError) as exc:
            print(exc)
        time.sleep(30)
    else:
        raise RuntimeError("Live proof or sitemap is stale. Retry after Pages finishes.")
    # Recheck only stale pages on retries. Removed URLs have no new revision.
    pending = {url for url in changed if url in current}
    for attempt in range(6):
        for url in sorted(pending):
            try:
                if current[url].encode() in live(url[len(BASE):]):
                    pending.remove(url)
            except (OSError, ValueError) as exc:
                print(exc)
        if not pending:
            break
        print("Waiting for", len(pending), "pages including", min(pending))
        time.sleep(30)
    else:
        raise RuntimeError("Stale pages, retry notification after cache propagation")
    for start in range(0, len(changed), 10000):
        body = json.dumps(dict(host=HOST, key=KEY, urlList=changed[start:start + 10000])).encode()
        req = Request("https://api.indexnow.org/indexnow", data=body,
                      headers={"Content-Type": "application/json; charset=utf-8"})
        with urlopen(req, timeout=40) as res:
            print("IndexNow HTTP", res.status)
            if res.status not in (200, 202):
                raise RuntimeError("IndexNow declined the submission")
    STATE.parent.mkdir(exist_ok=True)
    STATE.write_text(json.dumps(current, sort_keys=True))


if __name__ == "__main__":
    if sys.argv[1:] == ["notify"]:
        notify()
    elif len(sys.argv) == 3 and sys.argv[1] == "build":
        build(Path(sys.argv[2]))
    else:
        sys.exit("usage: indexnow.py build DIRECTORY | notify")
