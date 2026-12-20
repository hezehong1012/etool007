"""把 data/raw 下的原始数据整理成站点可直接消费的 JSON，并生成可追溯的 manifest。

原则：
- 每条记录保留 `l`（来源文件中的行号，1 起，含表头行）或 `i`（来源 JSON/序列中的序号），
  用户下载同一份来源文件即可按行号抽检。
- manifest 记录来源 URL、抓取时间、字节数、sha256、行数、许可说明，页面上的「来源」
  区块直接读它，禁止手写死。
"""
import csv
import hashlib
import json
import os
import re
import time

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(ROOT, "data", "build")

SOURCES = {
    "country-codes.csv": {
        "title": "country-codes (ISO 3166-1 + ISO 4217 + ITU dial codes)",
        "url": "https://github.com/datasets/country-codes",
        "download": "https://cdn.jsdelivr.net/gh/datasets/country-codes@master/data/country-codes.csv",
        "license": "Public Domain Dedication and License (PDDL) 1.0",
        "note": "Line numbers are the physical CSV lines; line 1 is the header row.",
    },
    "tlds-alpha-by-domain.txt": {
        "title": "IANA root zone TLD list",
        "url": "https://www.iana.org/domains/root/db",
        "download": "https://data.iana.org/TLD/tlds-alpha-by-domain.txt",
        "license": "IANA data, free to use and redistribute",
        "note": "Plain text, one TLD per line; comment lines start with # and keep their line numbers.",
    },
    "airport-codes.csv": {
        "title": "airport-codes (OurAirports)",
        "url": "https://github.com/datasets/airport-codes",
        "download": "https://cdn.jsdelivr.net/gh/datasets/airport-codes@master/data/airport-codes.csv",
        "license": "Public domain (source: OurAirports)",
        "note": "Line numbers are the physical CSV lines; line 1 is the header row.",
    },
    "US.txt": {
        "title": "GeoNames postal codes — United States",
        "url": "https://download.geonames.org/export/zip/",
        "download": "https://download.geonames.org/export/zip/US.zip",
        "license": "CC BY 4.0 (GeoNames)",
        "note": "Tab-separated, no header row, so line numbers are plain physical lines.",
    },
    "CA.txt": {
        "title": "GeoNames postal codes — Canada",
        "url": "https://download.geonames.org/export/zip/",
        "download": "https://download.geonames.org/export/zip/CA.zip",
        "license": "CC BY 4.0 (GeoNames)",
        "note": "Tab-separated, no header row, so line numbers are plain physical lines.",
    },
    "GB.txt": {
        "title": "GeoNames postal codes — United Kingdom",
        "url": "https://download.geonames.org/export/zip/",
        "download": "https://download.geonames.org/export/zip/GB.zip",
        "license": "CC BY 4.0 (GeoNames)",
        "note": "Tab-separated, no header row, so line numbers are plain physical lines.",
    },
}

BUILT_AT = time.strftime("%Y-%m-%d")

HTS_SOURCE = {
    "title": "USITC Harmonized Tariff Schedule of the United States",
    "url": "https://hts.usitc.gov/",
    "download": "https://hts.usitc.gov/reststop/exportList?from=CC01&to=CC99&format=JSON&styles=true",
    "license": "U.S. Government work — public domain (17 U.S.C. §105)",
    "note": "Line numbers are physical lines in the saved chapter export (data/raw/hts/chapter-CC.json); record numbers are the 1-based position in that chapter's JSON array as returned by the API.",
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def entry(name, rows, extra=None):
    path = os.path.join(RAW, name)
    meta = dict(SOURCES[name])
    meta["file"] = name
    meta["bytes"] = os.path.getsize(path)
    meta["sha256"] = sha256(path)
    meta["rows"] = rows
    meta["built_at"] = BUILT_AT
    if extra:
        meta.update(extra)
    return meta


def write_json(name, obj, pretty=False):
    path = os.path.join(OUT, name)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=None if pretty else (",", ":"))
    return os.path.getsize(path)


def hts_record_lines(path):
    """返回 JSON 数组每个元素的物理起始行号（1 起）。
    依据：导出文件是 pretty JSON，元素之间以 '}, {' 一行分隔，首元素与 '[' 同行。
    数量与 json 解析结果不一致时返回 None，调用方把 l 置空并只保留数组序号 i。"""
    starts = []
    with open(path, encoding="utf-8") as f:
        for n, line in enumerate(f, start=1):
            s = line.rstrip("\n")
            if n == 1 and s.lstrip().startswith("[ {"):
                starts.append(1)
            elif s == "}, {":
                starts.append(n + 1)
    return starts


def build_hts(manifest):
    src_dir = os.path.join(RAW, "hts")
    chapters_meta = {}
    cpath = os.path.join(src_dir, "_chapters.json")
    if os.path.exists(cpath):
        with open(cpath, encoding="utf-8") as f:
            chapters_meta = {str(c["c"]): c["title"] for c in json.load(f)}

    index, headings, per_chapter = [], [], []
    total_rows = 0
    total_bytes = 0
    combined = hashlib.sha256()
    empty_codes = 0

    for ch in range(1, 100):
        cc = f"{ch:02d}"
        path = os.path.join(src_dir, f"chapter-{cc}.json")
        if not os.path.exists(path):
            continue
        with open(path, "rb") as f:
            raw_bytes = f.read()
        combined.update(raw_bytes)
        total_bytes += len(raw_bytes)
        records = json.loads(raw_bytes.decode("utf-8"))
        starts = hts_record_lines(path)
        line_ok = starts is not None and len(starts) == len(records)

        lines = []
        stack = []  # [(indent, description)]
        for i, rec in enumerate(records, start=1):
            h = (rec.get("htsno") or "").strip()
            ind = int(rec.get("indent") or 0)
            desc = (rec.get("description") or "").strip()
            while stack and stack[-1][0] >= ind:
                stack.pop()
            if not h:
                empty_codes += 1
                if desc:
                    stack.append((ind, desc))
                continue
            item = {
                "h": h,
                "i": i,
                "l": starts[i - 1] if line_ok else None,
                "ind": ind,
                "d": desc,
                "u": rec.get("units") or [],
                "g": (rec.get("general") or "").strip(),
                "s": (rec.get("special") or "").strip(),
                "o": (rec.get("other") or "").strip(),
            }
            if ind > 0 and stack:
                item["p"] = " › ".join((d[:120] + "…") if len(d) > 120 else d for _, d in stack[-3:])
            fn = rec.get("footnotes") or []
            if fn:
                item["fn"] = " · ".join(f"{','.join(x.get('columns') or [])}: {x.get('value','').strip()}" for x in fn)[:400]
            add = rec.get("additionalDuties") or rec.get("addiitionalDuties") or ""
            if isinstance(add, str) and add.strip():
                item["ad"] = add.strip()
            lines.append(item)
            if desc:
                stack.append((ind, desc))

        size = write_json(os.path.join("hts", f"{cc}.json"), {"c": cc, "t": chapters_meta.get(str(ch), ""), "n": len(lines), "lines": lines})
        total_rows += len(lines)
        index.append({"c": cc, "n": len(lines), "t": chapters_meta.get(str(ch), ""), "b": len(raw_bytes)})
        per_chapter.append({
            "chapter": cc,
            "bytes": len(raw_bytes),
            "sha256": hashlib.sha256(raw_bytes).hexdigest(),
            "records": len(records),
            "lines": len(lines),
            "lines_kept_physical": line_ok,
            "json_bytes": size,
        })

        for item in lines:
            if len(item["h"]) == 4:
                headings.append({"h": item["h"], "d": item["d"][:160], "c": cc})

    write_json("hts/index.json", index)
    write_json("hts/headings.json", headings)
    write_json("hts/_meta.json", {"release": "2026HTSRev24", "built_at": BUILT_AT, "total_rows": total_rows, "chapters": per_chapter})

    meta = dict(HTS_SOURCE)
    meta.update({
        "file": "hts/chapter-*.json",
        "release": "2026HTSRev24",
        "bytes": total_bytes,
        "sha256": combined.hexdigest(),
        "rows": total_rows,
        "built_at": BUILT_AT,
        "json_bytes": sum(x["json_bytes"] for x in per_chapter),
        "chapters": len(per_chapter),
        "records_total": sum(x["records"] for x in per_chapter),
        "headings": len(headings),
        "structural_rows_dropped": empty_codes,
    })
    manifest.append(meta)


def build_countries(manifest):
    src = os.path.join(RAW, "country-codes.csv")
    rows = []
    with open(src, encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for idx, r in enumerate(reader, start=2):  # 第 1 行是表头
            a2 = (r.get("ISO3166-1-Alpha-2") or "").strip()
            name = (r.get("CLDR display name") or r.get("official_name_en") or "").strip()
            if not a2 or not name:
                continue
            rows.append({
                "a2": a2,
                "a3": (r.get("ISO3166-1-Alpha-3") or "").strip(),
                "num": (r.get("ISO3166-1-numeric") or "").strip(),
                "name": name,
                "official": (r.get("official_name_en") or "").strip(),
                "dial": (r.get("Dial") or "").strip(),
                "cur": (r.get("ISO4217-currency_alphabetic_code") or "").strip(),
                "curName": (r.get("ISO4217-currency_name") or "").strip(),
                "capital": (r.get("Capital") or "").strip(),
                "continent": (r.get("Continent") or "").strip(),
                "tld": (r.get("TLD") or "").strip(),
                "langs": (r.get("Languages") or "").strip(),
                "tz": (r.get("timezones") or "").strip(),
                "l": idx,
            })
    rows.sort(key=lambda x: x["name"])
    size = write_json("countries.json", rows)
    manifest.append(entry("country-codes.csv", len(rows), {"json_bytes": size, "used_rows": len(rows)}))


def build_tlds(manifest):
    src = os.path.join(RAW, "tlds-alpha-by-domain.txt")
    # cc TLD -> country name, taken from the country table so a search for
    # "japan" finds .jp without a second dataset on the client
    cc_name = {}
    cpath = os.path.join(OUT, "countries.json")
    if os.path.exists(cpath):
        with open(cpath, encoding="utf-8") as f:
            for c in json.load(f):
                tld = str(c.get("tld") or "").lstrip(".").lower()
                if tld and tld not in cc_name:
                    cc_name[tld] = c.get("name") or ""
    rows = []
    with open(src, encoding="utf-8") as f:
        for idx, line in enumerate(f, start=1):
            raw = line.strip()
            if not raw or raw.startswith("#"):
                continue
            tld = raw.lower()
            if tld.startswith("xn--"):
                kind = "idn"
            elif len(tld) == 2:
                kind = "cc"
            else:
                kind = "g"
            rec = {"t": tld, "k": kind, "l": idx}
            if kind == "cc" and cc_name.get(tld):
                rec["c"] = cc_name[tld]
            rows.append(rec)
    rows.sort(key=lambda x: (x["k"] != "cc", x["t"]))
    size = write_json("tlds.json", rows)
    manifest.append(entry("tlds-alpha-by-domain.txt", len(rows), {"json_bytes": size, "used_rows": len(rows)}))


def build_airports(manifest):
    src = os.path.join(RAW, "airport-codes.csv")
    rows = []
    with open(src, encoding="utf-8", newline="") as f:
        reader = csv.DictReader(f)
        for idx, r in enumerate(reader, start=2):
            iata = (r.get("iata_code") or "").strip().upper()
            if not iata:
                continue
            rows.append({
                "iata": iata,
                "icao": (r.get("ident") or "").strip().upper(),
                "name": (r.get("name") or "").strip(),
                "city": (r.get("municipality") or "").strip(),
                "cc": (r.get("iso_country") or "").strip(),
                "region": (r.get("iso_region") or "").strip(),
                "type": (r.get("type") or "").strip(),
                "gps": (r.get("coordinates") or "").strip(),
                "l": idx,
            })
    rows.sort(key=lambda x: x["iata"])
    size = write_json("airports.json", rows)
    manifest.append(entry("airport-codes.csv", len(rows), {"json_bytes": size, "used_rows": len(rows)}))


def build_postal(manifest):
    """邮编按首位字符分片，前端按需加载，避免一次拉几 MB。"""
    spec = [("US", "US.txt"), ("CA", "CA.txt"), ("GB", "GB.txt")]
    index = {}
    prefixes = {}
    for code, fname in spec:
        src = os.path.join(RAW, fname)
        if not os.path.exists(src):
            print(f"  skip {fname} (missing)")
            continue
        chunks = {}
        total = 0
        bucket = {}
        with open(src, encoding="utf-8") as f:
            for idx, line in enumerate(f, start=1):
                parts = line.rstrip("\n").split("\t")
                if len(parts) < 10:
                    continue
                postal = parts[1].strip()
                if not postal:
                    continue
                admin1 = parts[3].strip() or "Not stated"
                rec = [
                    postal,
                    parts[2].strip(),           # place name
                    admin1,                      # admin1 name
                    parts[4].strip(),            # admin1 code
                    parts[5].strip(),            # admin2 (county)
                    float(parts[9]) if parts[9] else None,   # lat
                    float(parts[10]) if len(parts) > 10 and parts[10] else None,  # lon
                    idx,
                ]
                key = re.sub(r"[^0-9A-Z]", "", postal.upper())[:1] or "_"
                chunks.setdefault(key, []).append(rec)
                st = bucket.setdefault(key, {})
                st.setdefault(admin1, {"n": 0, "c": parts[4].strip()})
                st[admin1]["n"] += 1
                total += 1
        for key, recs in chunks.items():
            write_json(f"postal/{code}-{key}.json", recs)
        write_json(f"postal/{code}-index.json", sorted(chunks))
        prefixes[code] = [
            {"d": k, "count": sum(v["n"] for v in st.values()),
             "states": [{"name": n, "code": v["c"], "count": v["n"]}
                        for n, v in sorted(st.items(), key=lambda kv: -kv[1]["n"])[:4]]}
            for k, st in sorted(bucket.items())
        ]
        index[code] = {"count": total, "chunks": len(chunks), "keys": sorted(chunks)}
        manifest.append(entry(fname, total, {"json_bytes": None, "chunks": len(chunks)}))
        print(f"  postal {code}: {total} rows / {len(chunks)} chunks")
    write_json("postal/index.json", index)
    write_json("postal/prefixes.json", prefixes)


def main():
    os.makedirs(OUT, exist_ok=True)
    manifest = []
    print("countries...")
    build_countries(manifest)
    print("tlds...")
    build_tlds(manifest)
    print("airports...")
    if os.path.exists(os.path.join(RAW, "airport-codes.csv")) and os.path.getsize(os.path.join(RAW, "airport-codes.csv")) > 0:
        build_airports(manifest)
    else:
        print("  skip airports (missing)")
    print("postal...")
    build_postal(manifest)
    print("hts...")
    if os.path.exists(os.path.join(RAW, "hts", "chapter-01.json")):
        build_hts(manifest)
    else:
        print("  skip hts (missing; run node scripts/fetch_hts.mjs)")

    manifest.sort(key=lambda m: m["file"])
    write_json("manifest.json", manifest, pretty=True)
    total = sum(m["rows"] for m in manifest)
    print(f"manifest: {len(manifest)} datasets, {total} rows -> data/build/manifest.json")


if __name__ == "__main__":
    main()
