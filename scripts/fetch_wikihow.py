#!/usr/bin/env python3
"""Fetch a wikiHow article and turn it into article.json (standard library only).

    python3 scripts/fetch_wikihow.py <wikihow-url> [-o article.json] [--html saved.html]

What it pulls out: title, intro, section headings, each step's bold sentence + body + bullets,
reader polls (sample size, percent, finding), Expert Q&A (question, answer, who answered),
tips / warnings, co-author / expert names and credentials, published / updated dates,
reference count. Every item keeps a stable id (s2.3 = section 2, step 3) so a script line can
cite where it came from.

Fallbacks when the plain GET is blocked or returns no steps, in order:
  1. the print view  (<url>?printable=1; wikiHow answers it with HTTP 404 but a full body, which is fine)
  2. the Wayback Machine's latest copy (web.archive.org/web/2id_/<url>)
  3. --html <file>: a page you saved yourself (browser "Save as", or a browser agent's dump)
If all fail, it exits 2 and says so; do not invent the article.
"""
import argparse, html, json, re, sys, time, urllib.request, urllib.error
from html.parser import HTMLParser

UA = ("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/124.0 Safari/537.36")
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}
SKIP_TEXT = {"script", "style", "noscript", "template", "svg", "button", "input"}


# ---------------------------------------------------------------- tiny DOM
class Node:
    __slots__ = ("tag", "attrs", "children", "parent")
    def __init__(self, tag, attrs, parent):
        self.tag, self.attrs, self.children, self.parent = tag, dict(attrs), [], parent
    @property
    def cls(self): return (self.attrs.get("class") or "").split()
    @property
    def id(self): return self.attrs.get("id") or ""
    def iter(self):
        for c in self.children:
            if isinstance(c, Node):
                yield c
                yield from c.iter()
    def find_all(self, tag=None, cls=None, id=None, pred=None):
        for n in self.iter():
            if tag and n.tag != tag: continue
            if cls and cls not in n.cls: continue
            if id and n.id != id: continue
            if pred and not pred(n): continue
            yield n
    def find(self, *a, **k): return next(self.find_all(*a, **k), None)
    def text(self, skip=None):
        out = []
        def walk(n):
            for c in n.children:
                if isinstance(c, str): out.append(c)
                elif c.tag in SKIP_TEXT or (skip and skip(c)): continue
                elif c.tag == "sup" or "ts_popup" in c.cls or c.attrs.get("hidden") is not None: continue
                else:
                    if c.tag in ("br", "p", "li", "div"): out.append(" ")
                    walk(c)
        walk(self)
        return clean("".join(out))


class Builder(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("root", {}, None); self.cur = self.root
    def handle_starttag(self, tag, attrs):
        n = Node(tag, attrs, self.cur); self.cur.children.append(n)
        if tag not in VOID: self.cur = n
    def handle_startendtag(self, tag, attrs):
        self.cur.children.append(Node(tag, attrs, self.cur))
    def handle_endtag(self, tag):
        n = self.cur
        while n is not None and n.tag != tag: n = n.parent
        if n is not None and n.parent is not None: self.cur = n.parent
    def handle_data(self, d): self.cur.children.append(d)


def clean(s):
    s = html.unescape(s).replace("\u00a0", " ")
    s = re.sub(r"\[\d+\]", "", s)              # footnote markers
    return re.sub(r"\s+", " ", s).strip()


# ---------------------------------------------------------------- fetching
def get(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "en-US,en;q=0.9",
                                               "Accept": "text/html,application/xhtml+xml"})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as e:      # wikiHow's print view answers 404 with the full article
        try: return e.code, e.read().decode("utf-8", "replace")
        except Exception: return e.code, ""
    except Exception as e:
        return 0, str(e)


def candidates(url):
    base = url.split("#")[0].split("?")[0]
    yield "direct", base
    yield "print view", base + "?printable=1"
    yield "wayback", "https://web.archive.org/web/2id_/" + base


# ---------------------------------------------------------------- parsing
POLL_RE = re.compile(r"We asked ([\d,]+) wikiHow readers(.*?),? and (\d+(?:\.\d+)?)% of them (?:agreed|said)(?: that)? (.*?)(?:\.|$)", re.I)


def parse(page, url):
    b = Builder(); b.feed(page); root = b.root
    art = {"url": url, "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())}

    # JSON-LD: headline, authors, dates
    ld = []
    for s in root.find_all("script"):
        if "ld+json" in (s.attrs.get("type") or ""):
            raw = "".join(c for c in s.children if isinstance(c, str))
            try:
                j = json.loads(raw); ld += j if isinstance(j, list) else [j]
            except Exception: pass
    articleld = next((j for j in ld if isinstance(j, dict) and j.get("@type") in ("Article", "HowTo", "NewsArticle")), {})
    h1 = root.find("h1")
    art["title"] = clean(h1.text()) if h1 else clean(articleld.get("headline", ""))
    t = root.find("title"); art["page_title"] = clean(t.text()) if t else ""
    art["headline"] = clean(articleld.get("headline", "")) or art["title"]
    art["date_published"] = articleld.get("datePublished")
    art["date_modified"] = articleld.get("dateModified")
    authors = articleld.get("author") or []
    if isinstance(authors, dict): authors = [authors]
    art["authors"] = [{"name": a.get("name"), "url": (a.get("sameAs") or [None])[0] if isinstance(a.get("sameAs"), list) else a.get("url")}
                      for a in authors if isinstance(a, dict)]

    # byline: "Co-authored by X and by wikiHow staff writer Y" + "Last Updated: ..."
    by = root.find(id="coauthor_byline")
    art["byline"] = by.text() if by else ""
    m = re.search(r"Last Updated:\s*([A-Z][a-z]+ \d{1,2}, \d{4})", art["byline"] + " " + root.text()[:200000])
    art["last_updated"] = m.group(1) if m else art["date_modified"]

    # experts: credentials from the Q&A / sidebar boxes
    experts = {}
    for n in root.find_all(cls="qa_expert_name"):
        a = n.find("a"); name = clean(a.text()) if a else ""
        rest = clean(n.text().replace(name, "", 1)) if name else ""
        if name: experts.setdefault(name, rest[:120])
    for n in root.find_all(cls="sp_expert_name"):
        experts.setdefault(clean(n.text()), "")
    art["experts"] = [{"name": k, "credential": v} for k, v in experts.items() if k]

    # intro
    intro = root.find(id="mf-section-0")
    art["intro"] = [clean(p.text()) for p in intro.find_all("p")] if intro else []
    art["intro"] = [p for p in art["intro"] if len(p) > 40]

    # sections + steps
    sections, polls = [], []
    sec_nodes = [n for n in root.iter() if n.tag == "div" and "section" in n.cls and "steps" in n.cls]
    for si, sec in enumerate(sec_nodes, 1):
        hd = sec.find(cls="mw-headline")
        heading = clean(hd.text()) if hd else ""
        steps = []
        for st in sec.find_all("div", cls="step"):
            bold = st.find("b", cls="whb") or st.find("b")
            bold_t = clean(bold.text()) if bold else ""
            bullets = []
            for li in st.find_all("li"):
                bt = li.text()
                if bt: bullets.append(bt)
            body = st.text(skip=lambda c: c is bold or c.tag in ("ul", "ol"))
            body = clean(body.replace(bold_t, "", 1)) if bold_t and body.startswith(bold_t) else body
            sid = f"s{si}.{len(steps) + 1}"
            step = {"id": sid, "bold": bold_t, "body": body, "bullets": []}
            for bi, bt in enumerate(bullets, 1):
                bid = f"{sid}.b{bi}"
                pm = POLL_RE.search(bt)
                if pm or bt.lower().startswith("reader poll"):
                    poll = {"id": bid, "text": re.sub(r"\s*\[Take Poll\]\s*$", "", bt), "section": heading}
                    if pm:
                        poll.update(sample=int(pm.group(1).replace(",", "")), who=clean(pm.group(2)),
                                    percent=float(pm.group(3)), finding=clean(pm.group(4)))
                    polls.append(poll)
                step["bullets"].append({"id": bid, "text": bt})
            steps.append(step)
        if heading or steps:
            sections.append({"id": f"s{si}", "heading": heading, "steps": steps})
    art["sections"] = sections
    art["polls"] = polls

    # Expert Q&A
    qa = []
    for qi, li in enumerate(root.find_all("li", cls="qa_aq"), 1):
        q = li.find(cls="qa_q_txt"); a = li.find(cls="qa_answer")
        who = li.find(cls="qa_expert_name"); lab = li.find(cls="qa_user_label")
        wname = ""
        if who:
            wa = who.find("a"); wname = clean(wa.text()) if wa else clean(who.text())
        qa.append({"id": f"qa{qi}", "question": clean(q.text()) if q else "", "answer": clean(a.text()) if a else "",
                   "answered_by": wname, "label": clean(lab.text()) if lab else "",
                   "votes_up": int(li.attrs.get("data-votes_up") or 0)})
    art["expert_qa"] = [x for x in qa if x["question"] and x["answer"]]

    # tips / warnings
    for key in ("tips", "warnings"):
        box = next((n for n in root.iter() if n.tag == "div" and "section" in n.cls and key in n.cls), None)
        art[key] = [li.text() for li in box.find_all("li")] if box else []
        art[key] = [x for x in art[key] if x][:20]

    refs = root.find(id="references") or next((n for n in root.iter() if n.tag == "div" and "references" in n.cls), None)
    art["reference_count"] = len(list(refs.find_all("li"))) if refs else None
    art["stats"] = {"sections": len(sections), "steps": sum(len(s["steps"]) for s in sections),
                    "polls": len(polls), "expert_qa": len(art["expert_qa"])}
    return art


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("url"); ap.add_argument("-o", "--out", default="article.json")
    ap.add_argument("--html", help="parse this saved HTML file instead of fetching")
    a = ap.parse_args()
    if a.html:
        art = parse(open(a.html, encoding="utf-8", errors="replace").read(), a.url); art["fetched_via"] = "saved html"
    else:
        art, tried = None, []
        for how, u in candidates(a.url):
            code, page = get(u)
            tried.append(f"{how}: HTTP {code}, {len(page)} bytes")
            if len(page) < 5000: continue
            cand = parse(page, a.url)
            if cand["stats"]["steps"] > 0:
                art = cand; art["fetched_via"] = f"{how} ({u}, HTTP {code})"; break
        if not art:
            sys.stderr.write("could not get the article:\n  " + "\n  ".join(tried) +
                             "\nSave the page by hand (or with a browser agent) and rerun with --html <file>.\n")
            sys.exit(2)
    json.dump(art, open(a.out, "w"), indent=1, ensure_ascii=False)
    s = art["stats"]
    print(f"{art['title']!r}: {s['sections']} sections, {s['steps']} steps, {s['polls']} polls, "
          f"{s['expert_qa']} expert Q&A, experts={[e['name'] for e in art['experts']]}, updated={art['last_updated']} "
          f"via {art['fetched_via']} -> {a.out}")


if __name__ == "__main__":
    main()
