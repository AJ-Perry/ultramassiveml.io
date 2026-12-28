#!/usr/bin/env python3
"""Build the one-page view of the current issue of The Control Plane.

Reads section 07 ("The Control Plane") from index.html, finds the issue page
that its "Read the whole issue on one page" link points to (for example
newsletter/2026-12-24.html), and writes that page with every story open.

The page is self-contained: inline CSS only, no scripts, no fonts or images
fetched from anywhere, and a Content-Security-Policy that blocks outside
requests. Story links to sources are ordinary links the reader can follow.

Usage:
  python3 tools/build_issue_page.py [SITE_ROOT]          write the page
  python3 tools/build_issue_page.py --check [SITE_ROOT]  exit 1 if it is missing or stale
Standard library only.
"""
import html
import re
import sys
from pathlib import Path


class BuildError(Exception):
    pass


def one(pattern, text, what, flags=re.S):
    m = re.search(pattern, text, flags)
    if not m:
        raise BuildError(f"could not find {what} in section 07")
    return m


def plain(fragment):
    """Text of an HTML fragment, unescaped, whitespace collapsed."""
    return " ".join(html.unescape(re.sub(r"<[^>]+>", " ", fragment)).split())


def slug(text, seen):
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:60].rstrip("-") or "story"
    base, n = s, 2
    while s in seen:
        s, n = f"{base}-{n}", n + 1
    seen.add(s)
    return s


def parse_issue(index_html):
    sec = one(r'<section id="newsletter"[^>]*>(.*?)</section>', index_html, "the newsletter section").group(1)
    href = one(r'<p class="nl-more">\s*<a href="(newsletter/(\d{4}-\d{2}-\d{2})\.html)">', sec, 'the "Read the whole issue" link')
    mast = one(r'<div class="nl-mast">(.*?)</div>\s*<div class="nl-cols">', sec, "the issue masthead").group(1)
    spans = re.findall(r"<span>(.*?)</span>", one(r'<p class="nl-date">(.*?)</p>', mast, "the issue date line").group(1), re.S)
    if len(spans) != 2:
        raise BuildError("the issue date line should have two parts")
    cols = one(r'<div class="nl-cols">(.*?)</div>\s*<p class="nl-more">', sec, "the story columns").group(1)
    groups, seen = [], set()
    for part in re.split(r'(?=<h4 class="nl-g">)', cols):
        h = re.search(r'<h4 class="nl-g">(.*?)</h4>', part, re.S)
        if not h:
            continue
        stories = []
        for d in re.finditer(r'<details class="nl-s"[^>]*>\s*<summary>(.*?)</summary>\s*<div>(.*?)</div>\s*</details>', part, re.S):
            meta = re.findall(r'<span class="nl-m">(.*?)</span>', d.group(1), re.S)
            title = one(r"<b>(.*?)</b>", d.group(1), "a story title").group(1)
            stories.append({"topic": meta[0] if meta else "", "basis": meta[1] if len(meta) > 1 else "",
                            "title": title, "body": d.group(2), "id": slug(plain(title), seen)})
        groups.append({"name": h.group(1), "id": slug(plain(h.group(1)), seen), "stories": stories})
    count = sum(len(g["stories"]) for g in groups)
    if count != len(re.findall(r'<details class="nl-s"', cols)):
        raise BuildError("some stories in section 07 did not parse; check their markup")
    if count == 0:
        raise BuildError("no stories found in section 07")
    who = re.search(r"<h3>Who writes it</h3>(.*?)</div>", sec, re.S)
    return {"path": href.group(1), "date": href.group(2), "issue": spans[0], "range": spans[1],
            "headline": one(r'<h3 class="nl-h">(.*?)</h3>', mast, "the issue headline").group(1),
            "lede": one(r'<p class="nl-lede">(.*?)</p>', mast, "the issue lede").group(1),
            "groups": groups, "who": who.group(1) if who else "", "count": count}


CSS = """
:root{--um-paper:#FFFFFF;--um-draft:#F5F8FC;--um-ice:#DCE8F8;--um-line:#C4D5EB;--um-ink:#0B1F3A;--um-prose:#2B4568;--um-cobalt:#1649A0;--um-cerulean:#2563EB;--um-plate-a:#0A2246;
--um-serif:"STIX Two Text","Cambria","Georgia","Times New Roman",serif;--um-sans:"Inter",-apple-system,"Segoe UI","Helvetica Neue",sans-serif;--um-mono:"JetBrains Mono","SFMono-Regular","Consolas",monospace}
html{color-scheme:light;scroll-behavior:smooth}
*{margin:0;padding:0;box-sizing:border-box}
body{color:var(--um-prose);font:400 16px/1.6 var(--um-sans);background:var(--um-draft) linear-gradient(rgba(15,52,115,.045) 1px,transparent 1px) 0 0/24px 24px}
a{color:var(--um-cobalt);text-decoration:underline;text-decoration-color:#9DB4D6;text-underline-offset:3px}a:hover{text-decoration-color:currentColor}
:focus-visible{outline:2px solid var(--um-cerulean);outline-offset:2px}
h1,h2,h3{font-family:var(--um-serif);color:var(--um-ink);letter-spacing:-.015em;font-weight:700}
b,strong{color:var(--um-ink)}
.fam{display:flex;flex-wrap:wrap;align-items:center;gap:6px 22px;min-height:38px;padding:8px 24px;background:var(--um-plate-a);color:#DCE8F8;font:500 13px/1.3 var(--um-sans)}
.fam a{color:inherit;text-decoration-color:#93C5FD80}.fam a:hover{color:#fff}.fam b{color:#fff}
.wrap{max-width:980px;margin:0 auto;padding:28px 24px 64px}
.sec-head{display:grid;grid-template-columns:96px minmax(0,1fr);gap:0 8px;padding-top:16px;margin-bottom:22px;border-top:3px double var(--um-ink)}
.sec-idx{font:400 34px/1.12 var(--um-serif);color:var(--um-cobalt);white-space:nowrap}
.sec-kicker{font:600 12.5px/1.5 var(--um-sans);color:var(--um-cobalt);margin-top:8px}
.sec-head h1{font-size:clamp(2rem,4vw,3rem);line-height:1.05}
.nl{border:1px solid var(--um-ink);background:#fff}
.nl-mast{padding:22px 28px 20px;border-bottom:3px double var(--um-ink)}
.nl-date{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 20px;font:500 13.5px/1.5 var(--um-sans);border-bottom:1px solid var(--um-line);padding-bottom:9px;margin-bottom:16px}
.nl-h{font-size:clamp(1.7rem,2.9vw,2.6rem);line-height:1.1;text-wrap:balance}
.nl-lede{font:400 18px/1.55 var(--um-serif);max-width:76ch;margin-top:10px}
.nl-toc{padding:14px 28px;border-bottom:1px solid var(--um-line);font-size:14.5px}
.nl-toc ol{list-style:none;display:flex;flex-wrap:wrap;gap:4px 22px}
.nl-alert{padding:12px 28px;border-bottom:2px solid #B42318;font-size:14.5px}.nl-alert b{color:#B42318}
.nl-grp{padding:20px 28px 8px}
.nl-g{font:700 22px/1.3 var(--um-serif);color:var(--um-ink);padding-bottom:7px;border-bottom:1px solid var(--um-ink)}
.nl-s{border-bottom:1px solid var(--um-line);padding:14px 0 6px}.nl-s:last-child{border-bottom:0}
.nl-m{display:flex;justify-content:space-between;gap:12px;font-size:12.5px;line-height:1.5}
.nl-s h3{font:600 19px/1.35 var(--um-serif);margin:2px 0 8px}
.nl-s>div{font-size:15.5px;line-height:1.6}.nl-s>div p{margin-bottom:10px;max-width:72ch}
.nl-do{background:var(--um-ice);border-left:3px solid var(--um-cobalt);color:var(--um-ink);padding:9px 13px}
.nl-src{font-size:14px;overflow-wrap:anywhere}
.nl-side{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));border-top:3px double var(--um-ink);background:var(--um-draft)}
.nl-side>div{padding:20px 28px 24px;font-size:14.5px;line-height:1.55;min-width:0}.nl-side>div+div{border-left:1px solid var(--um-line)}
.nl-side h2{font-size:19px;line-height:1.3;margin-bottom:6px}.nl-side p+p{margin-top:10px}
.nl-feed{overflow-wrap:anywhere}
.foot{margin-top:18px;font-size:13.5px}
@media(max-width:760px){.nl-side{grid-template-columns:minmax(0,1fr)}.nl-side>div+div{border-left:0;border-top:1px solid var(--um-line)}.sec-head{grid-template-columns:minmax(0,1fr)}.sec-idx{font-size:22px}}
@media(max-width:640px){.wrap{padding:20px 12px 48px}.nl-mast,.nl-toc,.nl-alert,.nl-grp,.nl-side>div{padding-inline:16px}}
@media print{body{background:#fff}.fam,.nl-toc,.foot{display:none}.nl{border:0}.nl-s{break-inside:avoid}}
""".strip()

FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' "
           "fill='%230A2246'/%3E%3Cpath d='M16 5 28 26H4Z' fill='none' stroke='%23FFFFFF' stroke-width='2.6' "
           "stroke-linejoin='round' stroke-linecap='round'/%3E%3C/svg%3E")


def render(issue):
    e = lambda s: html.escape(s, quote=True)
    t_head, t_range = plain(issue["headline"]), plain(issue["range"])
    toc = "".join(f'<li><a href="#{g["id"]}">{g["name"]}</a> ({len(g["stories"])})</li>' for g in issue["groups"])
    groups = []
    for g in issue["groups"]:
        items = "".join(
            f'<article class="nl-s" id="{s["id"]}"><p class="nl-m"><span>{s["topic"]}</span><span>{s["basis"]}</span></p>'
            f'<h3>{s["title"]}</h3><div>{s["body"]}</div></article>' for s in g["stories"])
        groups.append(f'<section class="nl-grp" aria-labelledby="{g["id"]}"><h2 class="nl-g" id="{g["id"]}">{g["name"]}</h2>{items}</section>')
    who = f'<div><h2>Who writes it</h2>{issue["who"]}</div>' if issue["who"] else ""
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="{FAVICON}">
<link rel="canonical" href="https://ultramassiveml.io/{e(issue['path'])}">
<link rel="alternate" type="application/rss+xml" title="The Control Plane" href="/newsletter.xml">
<title>{e(issue['issue'])}: {e(t_head)} · The Control Plane · UltraMassive</title>
<meta name="description" content="{e(plain(issue['issue']))} of The Control Plane, {e(t_range)}. {e(plain(issue['lede']))}">
<style>
{CSS}
</style>
</head>
<body>
<nav class="fam" aria-label="Site"><b>UltraMassive</b><a href="/">Home</a><a href="/#newsletter">§ 07 The Control Plane</a><a href="/bulletin/">Technical Bulletin</a></nav>
<main class="wrap">
<header class="sec-head"><div class="sec-idx" aria-hidden="true">§ 07</div><div><div class="sec-kicker">Weekly technical bulletin · whole issue</div><h1>The Control Plane</h1></div></header>
<div class="nl">
<div class="nl-mast"><p class="nl-date"><span>{issue['issue']}</span><span>{issue['range']}</span></p><h2 class="nl-h">{issue['headline']}</h2><p class="nl-lede">{issue['lede']}</p></div>
<nav class="nl-toc" aria-label="In this issue"><ol>{toc}</ol></nav>
<p class="nl-alert"><b>Security alerts</b> found since this issue are on the <a href="/bulletin/">Technical Bulletin</a>, which is updated during the week.</p>
{''.join(groups)}
<aside class="nl-side">
<div><h2>Get it every week</h2><p>One email a week. Stop at any time by replying "unsubscribe".</p><p><a href="mailto:contact@ultramassiveml.io?subject=Subscribe%20to%20The%20Control%20Plane&amp;body=Please%20send%20me%20The%20Control%20Plane%20each%20week%20at%20this%20address.%0D%0A%0D%0AI%20can%20stop%20it%20at%20any%20time%20by%20replying%20%22unsubscribe%22.">Subscribe by email</a></p></div>
<div><h2>Or use a feed reader</h2><p>No address needed. Add this link:</p><p><a class="nl-feed" href="/newsletter.xml">ultramassiveml.io/newsletter.xml</a></p></div>
{who}
</aside>
</div>
<p class="foot"><a href="/#newsletter">Back to The Control Plane on ultramassiveml.io</a></p>
</main>
</body>
</html>
"""


def main(argv):
    check = "--check" in argv
    args = [a for a in argv if a != "--check"]
    root = Path(args[0] if args else Path(__file__).resolve().parent.parent)
    try:
        issue = parse_issue((root / "index.html").read_text(encoding="utf-8"))
    except BuildError as err:
        print(f"build_issue_page: {err}", file=sys.stderr)
        return 2
    out = root / issue["path"]
    page = render(issue)
    if check:
        if not out.exists() or out.read_text(encoding="utf-8") != page:
            print(f"build_issue_page: {issue['path']} is missing or out of date; run tools/build_issue_page.py", file=sys.stderr)
            return 1
        print(f"{issue['path']} is up to date ({issue['count']} stories)")
        return 0
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf-8")
    print(f"wrote {issue['path']} ({issue['count']} stories in {len(issue['groups'])} groups)")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
