#!/usr/bin/env python3
"""Extract the source artifacts into typed JSON data modules.

Reads:
  legacy/catalogo_ejercicios_hevy_con_urls.xlsx  -> src/data/catalog.json
  (legacy/index.html -> routine.json was a one-off, now scripts/migrate-routine-to-v1.mjs)

The xlsx stores strings inline (no sharedStrings.xml); image URLs live in
the sheet1 hyperlink relationships. The HTML parser captures verbatim inner
HTML for alternatives and load values so the rendered page stays 1:1.

Run: npm run extract   (python3 stdlib only, no third-party deps)
"""
import html
import json
import re
import xml.etree.ElementTree as ET
import zipfile
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LEGACY = ROOT / "legacy"
OUT = ROOT / "src" / "data"

M = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
R = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def extract_catalog() -> list[dict]:
    z = zipfile.ZipFile(LEGACY / "catalogo_ejercicios_hevy_con_urls.xlsx")
    root = ET.fromstring(z.read("xl/worksheets/sheet1.xml"))
    rels = ET.fromstring(z.read("xl/worksheets/_rels/sheet1.xml.rels"))
    hmap = {rel.get("Id"): rel.get("Target") for rel in rels}
    hyperlinks = {h.get("ref"): hmap.get(h.get(R + "id"), "") for h in root.iter(M + "hyperlink")}

    def colnum(ref: str) -> int:
        n = 0
        for ch in re.match(r"([A-Z]+)", ref).group(1):
            n = n * 26 + ord(ch) - 64
        return n - 1

    rows = []
    for row in root.iter(M + "row"):
        cells = {}
        for c in row:
            ref = c.get("r")
            if c.get("t") == "inlineStr":
                txt = "".join(el.text or "" for el in c.iter(M + "t"))
            else:
                v = c.find(M + "v")
                txt = v.text if v is not None else ""
            if ref in hyperlinks:
                txt = hyperlinks[ref]
            cells[colnum(ref)] = txt
        if cells:
            rows.append([cells.get(j, "") for j in range(max(cells) + 1)])

    header, *data = rows
    assert header[:4] == ["Grupo muscular", "Ejercicio (nombre en el catálogo)", "Equipo", "Cómo buscarlo en el catálogo"], header
    catalog = []
    for group, name, equipment, terms, url in data:
        assert name and url.startswith("https://"), (name, url)
        catalog.append({
            "name": name,
            "muscleGroup": group,
            "equipment": equipment,
            "searchTerms": terms,
            "imageUrl": url,
        })
    return catalog


class RoutineParser(HTMLParser):
    """Capture the routine structure and verbatim inner HTML fragments."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack = []            # (tag, classes, id)
        self.capture = None        # dict(kind, target, depth, buf)
        self.meta = {}
        self.nav = []
        self.days = []
        self.why_items = []
        self._cur = None           # current day / exercise / load being built
        self._text_target = None   # where handle_data text goes
        self._dt = None

    # -- helpers ----------------------------------------------------------
    def _cls(self, attrs):
        return dict(attrs).get("class", "").split()

    def _in(self, tag, cls=None, id_=None):
        for t, c, i in self.stack:
            if t == tag and (cls is None or cls in c) and (id_ is None or i == id_):
                return True
        return False

    def _start_capture(self, kind, key):
        self.capture = {"kind": kind, "key": key, "depth": len(self.stack), "buf": []}

    def _flush_capture(self):
        cap = self.capture
        raw = "".join(cap["buf"])
        kind, key = cap["kind"], cap["key"]
        if kind == "alt":
            # The legacy page prefixed an emoji; the app renders a Lucide icon instead.
            self._cur["ex"]["altHtml"] = raw.replace("\U0001F504", "").strip()
        elif kind == "val":
            self._cur["load"]["valHtml"] = raw.strip()
        elif kind == "reglas":
            # The close button (a text glyph) is rendered by the page with a Lucide icon.
            raw = re.sub(r'\s*<form method="dialog" class="why-close-form">.*?</form>', "", raw, count=1, flags=re.S)
            self.meta["reglasInnerHtml"] = raw.strip()
        self.capture = None

    # -- parser events ----------------------------------------------------
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        cls = a.get("class", "").split()
        id_ = a.get("id")
        self.stack.append((tag, cls, id_))

        if self.capture is not None:
            if len(self.stack) > self.capture["depth"]:
                self.capture["buf"].append(self.get_starttag_text())
            return

        if tag == "title":
            self._text_target = ("meta", "title")
        elif tag == "meta":
            if a.get("name") == "description":
                self.meta["description"] = a.get("content", "")
            elif a.get("name") == "theme-color":
                self.meta["themeColor"] = a.get("content", "")
        elif tag == "span" and "eyebrow" in cls:
            self._text_target = ("meta", "eyebrow")
        elif tag == "h1" and self._in("header", "top"):
            self._text_target = ("meta", "h1")
        elif tag == "p" and self._in("header", "top") and "day-sub" not in cls:
            self._text_target = ("meta", "intro")
        elif tag == "p" and "hint" in cls:
            self._text_target = ("meta", "hint")
        elif tag == "button" and "reset-done" in cls:
            self._text_target = ("meta", "resetLabel")
        elif tag == "footer":
            self._text_target = ("meta", "footer")
        elif tag == "a" and self._in("nav", "days"):
            self._cur_nav = {"href": a.get("href", ""), "short": "", "label": ""}
            self.nav.append(self._cur_nav)
        elif tag == "span" and "s" in cls and self._in("nav", "days"):
            self._text_target = ("nav", "short")
        elif tag == "span" and "l" in cls and self._in("nav", "days"):
            self._text_target = ("nav", "label")
        elif tag == "section" and "day" in cls:
            self._cur = {"day": {"id": id_, "num": "", "title": "", "sub": "", "exercises": []}}
            self.days.append(self._cur["day"])
        elif tag == "span" and "day-num" in cls:
            self._text_target = ("day", "num")
        elif tag == "h2" and self._in("div", "day-head"):
            self._text_target = ("day", "title")
        elif tag == "p" and "day-sub" in cls:
            self._text_target = ("day", "sub")
        elif tag == "article" and "ex" in cls:
            ex = {"num": "", "name": "", "hevy": "", "image": "", "imageAlt": "",
                  "altHtml": "", "tier": "", "sets": "", "rest": "", "loads": []}
            self._cur["ex"] = ex
            self._cur["day"]["exercises"].append(ex)
        elif tag == "span" and "ex-num" in cls:
            self._text_target = ("ex", "num")
        elif tag == "img" and "ex-img" in cls:
            self._cur["ex"]["image"] = a.get("src", "")
            self._cur["ex"]["imageAlt"] = a.get("alt", "")
        elif tag == "h3" and self._in("article", "ex"):
            self._text_target = ("ex", "name")
        elif tag == "code" and "hevy" in cls:
            self._text_target = ("ex", "hevy")
        elif tag == "p" and "alt" in cls:
            self._start_capture("alt", None)
        elif tag == "span" and "tag" in cls:
            kind = "tier" if "tier" in cls else ("rest" if "rest" in cls else "sets")
            self._text_target = ("tag", kind)
        elif tag == "div" and "load" in cls:
            load = {"who": "", "valHtml": "", "cable": False}
            self._cur["load"] = load
            self._cur["ex"]["loads"].append(load)
        elif tag == "span" and "who" in cls:
            self._text_target = ("load", "who")
        elif tag == "span" and "val" in cls:
            if "cable" in cls:
                self._cur["load"]["cable"] = True
            self._start_capture("val", None)
        elif tag == "dialog" and id_ == "reglas-dialog":
            self._start_capture("reglas", None)
        elif tag == "h2" and id_ == "por-que-title":
            self._text_target = ("meta", "whyTitle")
        elif tag == "dt" and self._in("dl", "why"):
            self._dt = ""
            self._text_target = ("why", "dt")
        elif tag == "dd" and self._in("dl", "why"):
            self._text_target = ("why", "dd")

    def handle_startendtag(self, tag, attrs):
        if self.capture is not None and len(self.stack) >= self.capture["depth"]:
            self.capture["buf"].append(self.get_starttag_text())
            return
        self.handle_starttag(tag, attrs)
        self.stack.pop()

    def handle_endtag(self, tag):
        if self.capture is not None:
            if len(self.stack) > self.capture["depth"]:
                self.capture["buf"].append(f"</{tag}>")
            elif len(self.stack) == self.capture["depth"]:
                self._flush_capture()
        # pop matching frame
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] == tag:
                del self.stack[i:]
                break
        if tag in ("h1", "h2", "h3", "p", "span", "code", "dt", "dd", "footer", "title", "button"):
            self._text_target = None
        if tag == "dd" and self._dt is not None:
            self.why_items.append({"term": self._dt, "detail": self._last_dd})
            self._dt = None

    def handle_data(self, data):
        if self.capture is not None:
            self.capture["buf"].append(html.escape(data, quote=False))
            return
        t = self._text_target
        if not t:
            return
        text = data.strip()
        if not text:
            return
        kind, key = t
        if kind == "meta":
            self.meta[key] = self.meta.get(key, "") + text if key in ("intro",) else text
        elif kind == "nav":
            self._cur_nav[key] += data if key == "label" else text
        elif kind == "day":
            self._cur["day"][key] = text
        elif kind == "ex":
            self._cur["ex"][key] = text
        elif kind == "tag":
            self._cur["ex"][key] = text
        elif kind == "load":
            self._cur["load"][key] = text
        elif kind == "why":
            if key == "dt":
                self._dt = (self._dt or "") + text
            else:
                self._last_dd = text


def extract_routine() -> dict:
    parser = RoutineParser()
    parser.feed((LEGACY / "index.html").read_text(encoding="utf-8"))
    assert len(parser.days) == 6, len(parser.days)
    assert sum(len(d["exercises"]) for d in parser.days) == 36
    for day in parser.days:
        for ex in day["exercises"]:
            assert ex["name"] and ex["hevy"] and ex["image"] and ex["altHtml"], ex["name"]
            assert ex["tier"] and ex["sets"] and ex["rest"], ex["name"]
            assert ex["loads"] and all(l["who"] and l["valHtml"] for l in ex["loads"]), ex["name"]
    return {
        "meta": {
            "title": parser.meta["title"],
            "description": parser.meta["description"],
            "themeColor": parser.meta["themeColor"],
            "eyebrow": parser.meta["eyebrow"],
            "h1": parser.meta["h1"],
            "intro": parser.meta["intro"],
            "hint": parser.meta["hint"],
            "resetLabel": parser.meta["resetLabel"],
            "footer": parser.meta["footer"],
            "whyTitle": parser.meta["whyTitle"],
            "whyItems": parser.why_items,
            "reglasInnerHtml": parser.meta["reglasInnerHtml"],
        },
        "nav": parser.nav,
        "days": parser.days,
    }


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    catalog = extract_catalog()
    # The xlsx only holds the original exercises: keep the ones added to catalog.json since (the Hevy list).
    target = OUT / "catalog.json"
    if target.exists():
        names = {e["name"] for e in catalog}
        catalog += [e for e in json.loads(target.read_text(encoding="utf-8")) if e["name"] not in names]
    # routine.json is no longer extracted: it is the schema-v1 contract file (see docs/routine-contract.md),
    # produced by the gym-coach skill and installed with `npm run routine:import`.
    target.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"catalog: {len(catalog)} exercises, {len({e['muscleGroup'] for e in catalog})} muscle groups")


if __name__ == "__main__":
    main()