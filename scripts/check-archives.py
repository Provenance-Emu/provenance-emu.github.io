"""Validate the rendered archive URLs, including any tag/category consolidation."""
import sys
from html.parser import HTMLParser
from pathlib import Path
from xml.etree import ElementTree


class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonicals = []
        self.social = []

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "link" and a.get("rel") == "canonical":
            self.canonicals.append(a.get("href"))
        if tag == "meta" and a.get("property") == "og:url":
            self.social.append(a.get("content"))


root = Path(sys.argv[1])
base = "https://provenance-emu.com/"
urls = [el.text for el in ElementTree.parse(root / "sitemap.xml").iterfind(".//{*}loc")]
pages = list(root.glob("categories/*/index.html")) + list(root.glob("tags/*/index.html"))
roots = set(pages)
for archive in roots:
    pages.extend(p for p in archive.parent.glob("page/*/index.html") if p.parent.name != "1")
if not pages:
    raise SystemExit("No archive pages found")
for page in pages:
    head = Head()
    head.feed(page.read_text(encoding="utf-8"))
    path = page.parent.relative_to(root).as_posix() + "/"
    source = base + path
    if len(head.canonicals) != 1 or head.canonicals != head.social:
        raise SystemExit(f"{page}: conflicting canonical or og:url {head.canonicals} {head.social}")
    target = head.canonicals[0]
    if target not in (source, base + path.replace("categories/", "tags/", 1)):
        raise SystemExit(f"{page}: unexpected target {target}")
    if page not in roots:
        term = page.parents[2]
        tag = root / "tags" / term.name
        if term.parent.name == "categories" and (base + "categories/" + term.name + "/") not in urls:
            if target == source or not (tag / "page" / page.parent.name / "index.html").is_file():
                raise SystemExit(f"{page}: missing corresponding tag pagination")
        if source in urls:
            raise SystemExit(f"{page}: pagination unexpectedly in sitemap")
    elif urls.count(target) != 1 or (target != source and source in urls):
        raise SystemExit(f"{page}: sitemap disagrees with {target}")
print(f"Validated {len(pages)} term archives")
