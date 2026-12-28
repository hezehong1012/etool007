#!/usr/bin/env python3
"""英国单元的数据构建。

输入（ONS 官方原始文件，保留原样以便复核）：
  data/raw/onspd.zip                          ONS Postcode Directory (August 2026)
    Data/ONSPD_AUG_2026_UK.csv                全量邮编（约 1.4 GB、280 万行）
    Documents/LAD ... as at 04_25.csv         地方政府区名称
  data/raw/BUA ... as at 04_24.csv            建成区名称（城镇名的主要来源）

输出（data/build/）：
  areas.json        [{c:"AB", name:"Aberdeen", n: 邮编区数量}]
  addr/{area}.json  {area, n, rows: [[postcode, town, ladCode, buaCode, line]]}
  names.json        姓氏/名字（人工整理）
  streets.json      街名/类型/单元（人工整理）
  manifest.json     源文件行数、字节、sha256、保留与排除计数、built_at

原则：
  * 只保留「在用」邮编（doterm 为空）。
  * 只保留英格兰、威尔士、苏格兰、北爱尔兰四个国家代码。
  * 每个邮编区（outward code，如 SW1A）最多保留 6 个真实邮编，
    用固定种子的蓄水池抽样，保证同一份文件每次构建结果相同。
  * 城镇名优先取建成区（BUA）名称，其次地方政府区（LAD）名称。
    ONSPD 不含 Royal Mail 的 post town，那是付费 PAF 数据，此处不伪造。
"""
import csv
import hashlib
import json
import os
import random
import re
import sys
import urllib.request
import zipfile
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "data", "raw")
CURATED = os.path.join(ROOT, "data", "curated")
BUILD = os.path.join(ROOT, "data", "build")
ADDR = os.path.join(BUILD, "addr")

ZIP_NAME = "onspd.zip"
ZIP_URL = ("https://www.arcgis.com/sharing/rest/content/items/"
           "9e5a92a3cfb14dc7ad43d6ea7a7b8c7f/data?f=json")
LANDING = ("https://open-geography-portalx-ons.hub.arcgis.com/datasets/"
           "9e5a92a3cfb14dc7ad43d6ea7a7b8c7f")
CSV_IN_ZIP = "Data/ONSPD_AUG_2026_UK.csv"
LAD_IN_ZIP = "Documents/LAD Local Authority District names and codes UK as at 04_25.csv"
BUA_IN_ZIP = "Documents/BUA Built Up Area names and codes EW as at 04_24.csv"

COUNTRIES = {
    "E92000001": "England",
    "W92000004": "Wales",
    "S92000003": "Scotland",
    "N92000002": "Northern Ireland",
}
SAMPLES_PER_DISTRICT = 6

LAD_PREFIXES = (
    "City of ", "London Borough of ", "Royal Borough of ", "Borough of ",
    "District of ", "County of ", "The ",
)
LAD_SUFFIXES = (", City of", " City Council", " Council")


def clean_bua(name: str) -> str:
    """'Leeds (Leeds)' -> 'Leeds'；ONS 用括号做同名建成区的消歧。"""
    if name.endswith(")") and " (" in name:
        return name[: name.rindex(" (")].strip()
    return name


def clean_lad(name: str) -> str:
    """'City of Edinburgh' -> 'Edinburgh'；'Kingston upon Hull, City of' -> 'Kingston upon Hull'。"""
    out = name
    changed = True
    while changed:
        changed = False
        for p in LAD_PREFIXES:
            if out.startswith(p) and len(out) > len(p) + 2:
                out = out[len(p):]
                changed = True
        for s in LAD_SUFFIXES:
            if out.endswith(s) and len(out) > len(s) + 2:
                out = out[: -len(s)]
                changed = True
    return out


def ensure_zip():
    path = os.path.join(RAW, ZIP_NAME)
    if os.path.exists(path) and os.path.getsize(path) > 10_000_000:
        return path
    os.makedirs(RAW, exist_ok=True)
    print("downloading", ZIP_URL, file=sys.stderr)
    urllib.request.urlretrieve(ZIP_URL, path)
    return path


def load_names(zf, member, code_col, name_col):
    with zf.open(member) as fh:
        text = (line.decode("utf-8-sig") for line in fh)
        out = {}
        for row in csv.DictReader(text):
            code = (row.get(code_col) or "").strip()
            name = (row.get(name_col) or "").strip()
            if code and name:
                out[code] = name
        return out


def main():
    zpath = ensure_zip()
    sha = hashlib.sha256()
    with open(zpath, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            sha.update(chunk)
    zip_sha = sha.hexdigest()

    os.makedirs(ADDR, exist_ok=True)
    for f in os.listdir(ADDR):
        if f.endswith(".json"):
            os.remove(os.path.join(ADDR, f))

    dists = {}          # outward -> {"lad": {code: n}, "bua": {code: n}, "samples": [[...]], "seen": n}
    rng = random.Random(20261227)
    total = 0
    live = 0

    with zipfile.ZipFile(zpath) as zf:
        lad_names = load_names(zf, LAD_IN_ZIP, "LAD25CD", "LAD25NM")
        bua_names = load_names(zf, BUA_IN_ZIP, "BUA24CD", "BUA24NM")

        with zf.open(CSV_IN_ZIP) as raw:
            import io
            text = io.TextIOWrapper(raw, encoding="utf-8", errors="replace", newline="")
            reader = csv.DictReader(text)
            for row in reader:
                total += 1
                line = total + 1  # 表头是第 1 行
                if (row.get("doterm") or "").strip():
                    continue
                ctry = (row.get("ctry26cd") or "").strip()
                if ctry not in COUNTRIES:
                    continue
                pcds = (row.get("pcds") or "").strip()
                if " " not in pcds:
                    continue
                lad_code = (row.get("lad26cd") or "").strip()
                # 没有地方政府区的记录属于非地理邮编（企业号段、海外领地等），直接跳过
                if not lad_code:
                    continue
                live += 1
                outward = pcds.split(" ")[0]
                d = dists.setdefault(outward, {"lad": {}, "bua": {}, "samples": [], "seen": 0})
                lad = lad_code
                bua = (row.get("bua24cd") or "").strip()
                d["lad"][lad] = d["lad"].get(lad, 0) + 1
                d["bua"][bua] = d["bua"].get(bua, 0) + 1
                d["seen"] += 1
                rec = [pcds, lad, bua, line]
                # 蓄水池抽样：每个邮编区保留固定数量的真实邮编，结果可复现
                if len(d["samples"]) < SAMPLES_PER_DISTRICT:
                    d["samples"].append(rec)
                else:
                    j = rng.randrange(d["seen"])
                    if j < SAMPLES_PER_DISTRICT:
                        d["samples"][j] = rec

    # 邮编区 -> 邮编区域（字母前缀，如 SW1A -> SW）
    areas = {}
    unknown_lad = 0
    for outward, d in dists.items():
        area = re.match(r"^[A-Z]+", outward).group(0)
        lad = max(d["lad"].items(), key=lambda kv: kv[1])[0]
        bua = max(d["bua"].items(), key=lambda kv: kv[1])[0] if d["bua"] else ""
        town = clean_bua(bua_names.get(bua, "")) or clean_lad(lad_names.get(lad, ""))
        if not town:
            unknown_lad += 1
            town = "Unknown"
        for rec in d["samples"]:
            # rec: [pcds, lad, bua, line] -> [postcode, town, ladCode, buaCode, line]
            areas.setdefault(area, []).append([rec[0], town, rec[1], rec[2], rec[3]])

    index = []
    for area in sorted(areas):
        rows = sorted(areas[area], key=lambda r: r[0])
        with open(os.path.join(ADDR, area + ".json"), "w", encoding="utf-8") as fh:
            json.dump({"area": area, "n": len(rows), "rows": rows}, fh,
                      ensure_ascii=False, separators=(",", ":"))
        index.append({"c": area, "n": len(rows)})

    names = {
        "surnames": json.load(open(os.path.join(CURATED, "surnames.json"), encoding="utf-8")),
        "male": json.load(open(os.path.join(CURATED, "given_male.json"), encoding="utf-8")),
        "female": json.load(open(os.path.join(CURATED, "given_female.json"), encoding="utf-8")),
    }
    with open(os.path.join(BUILD, "names.json"), "w", encoding="utf-8") as fh:
        json.dump(names, fh, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(BUILD, "streets.json"), "w", encoding="utf-8") as fh:
        json.dump(json.load(open(os.path.join(CURATED, "streets.json"), encoding="utf-8")),
                  fh, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(BUILD, "areas.json"), "w", encoding="utf-8") as fh:
        json.dump(index, fh, ensure_ascii=False, indent=1)

    manifest = [{
        "file": CSV_IN_ZIP.split("/")[-1],
        "title": "ONS Postcode Directory (August 2026), live postcodes only",
        "rows": total,
        "used_rows": sum(a["n"] for a in index),
        "live_rows": live,
        "districts": len(dists),
        "zip_bytes": os.path.getsize(zpath),
        "zip_sha256": zip_sha,
        "download": ZIP_URL,
        "landing": LANDING,
        "built_at": date.today().isoformat(),
        "note": "Chaque ligne = un code postal. Seuls les codes postaux en service "
                "(doterm vide) des quatre nations du Royaume-Uni sont conservés ; "
                "l'échantillonnage par district est déterministe (graine 20261227).",
    }]
    with open(os.path.join(BUILD, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)

    print(f"total={total} live={live} districts={len(dists)} areas={len(index)} "
          f"kept={manifest[0]['used_rows']} unknown_town={unknown_lad}")
    print(f"zip_sha256={zip_sha}")


if __name__ == "__main__":
    main()
