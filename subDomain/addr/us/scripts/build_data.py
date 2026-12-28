"""美国 ZIP 数据构建。

输入（data/raw，均来自美国人口普查局 Census Bureau 官方站点）：
  tab20_zcta520_place20_natl.txt   2020 ZCTA5 × Place 关系表（竖线分隔）
  tab20_zcta520_county20_natl.txt  2020 ZCTA5 × County 关系表（竖线分隔）

输出（data/build）：
  states.json      州清单 + 每州邮编条数 + 首条样本（用于下拉框与页面）
  names.json       策展姓名（从 data/curated 汇总）
  streets.json     街区素材（从 data/curated 汇总）
  manifest.json    数据出处清单（文件、URL、行数、sha256、构建时间）
  addr/{fips}.json 按州的邮编分片

可回溯性：每条邮编记录都带两个官方文件的**物理行号**（含表头计为第 1 行），
tests/check.mjs 会读取原始文件按行号回查，确认邮编、市、州三者一致。
"""
import hashlib
import io
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
CURATED = os.path.join(ROOT, "data", "curated")
BUILD = os.path.join(ROOT, "data", "build")

PLACE_REL = "tab20_zcta520_place20_natl.txt"
COUNTY_REL = "tab20_zcta520_county20_natl.txt"

PLACE_URL = "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_place20_natl.txt"
COUNTY_URL = "https://www2.census.gov/geo/docs/maps-data/data/rel2020/zcta520/tab20_zcta520_county20_natl.txt"
REL_LANDING = "https://www.census.gov/geographies/reference-files/time-series/geo/relationship-files.html"

# 50 州 + DC + 波多黎各。AS(60)/GU(66)/MP(69)/VI(78) 排除，见 manifest 的 note。
STATES = [
    ("01", "AL", "Alabama"), ("02", "AK", "Alaska"), ("04", "AZ", "Arizona"),
    ("05", "AR", "Arkansas"), ("06", "CA", "California"), ("08", "CO", "Colorado"),
    ("09", "CT", "Connecticut"), ("10", "DE", "Delaware"), ("11", "DC", "District of Columbia"),
    ("12", "FL", "Florida"), ("13", "GA", "Georgia"), ("15", "HI", "Hawaii"),
    ("16", "ID", "Idaho"), ("17", "IL", "Illinois"), ("18", "IN", "Indiana"),
    ("19", "IA", "Iowa"), ("20", "KS", "Kansas"), ("21", "KY", "Kentucky"),
    ("22", "LA", "Louisiana"), ("23", "ME", "Maine"), ("24", "MD", "Maryland"),
    ("25", "MA", "Massachusetts"), ("26", "MI", "Michigan"), ("27", "MN", "Minnesota"),
    ("28", "MS", "Mississippi"), ("29", "MO", "Missouri"), ("30", "MT", "Montana"),
    ("31", "NE", "Nebraska"), ("32", "NV", "Nevada"), ("33", "NH", "New Hampshire"),
    ("34", "NJ", "New Jersey"), ("35", "NM", "New Mexico"), ("36", "NY", "New York"),
    ("37", "NC", "North Carolina"), ("38", "ND", "North Dakota"), ("39", "OH", "Ohio"),
    ("40", "OK", "Oklahoma"), ("41", "OR", "Oregon"), ("42", "PA", "Pennsylvania"),
    ("44", "RI", "Rhode Island"), ("45", "SC", "South Carolina"), ("46", "SD", "South Dakota"),
    ("47", "TN", "Tennessee"), ("48", "TX", "Texas"), ("49", "UT", "Utah"),
    ("50", "VT", "Vermont"), ("51", "VA", "Virginia"), ("53", "WA", "Washington"),
    ("54", "WV", "West Virginia"), ("55", "WI", "Wisconsin"), ("56", "WY", "Wyoming"),
    ("72", "PR", "Puerto Rico"),
]
STATE_BY_FIPS = {c: (abbr, name) for c, abbr, name in STATES}

# NAMELSAD 尾部的法定类型后缀，去掉后得到口语城市名
PLACE_SUFFIXES = [
    " consolidated government", " metropolitan government", " urban county",
    " city and borough", " city-balance", " balance", " municipality",
    " zona urbana", " comunidad", " borough", " census area", " village",
    " city", " town", " CDP", " plantation", " gore", " grant", " location",
    " purchase", " UT", "CCD",
]


def clean_place(name):
    n = name.strip()
    changed = True
    while changed:
        changed = False
        for suf in PLACE_SUFFIXES:
            if n.endswith(suf) and len(n) > len(suf):
                n = n[: -len(suf)].strip()
                changed = True
    return n


def clean_county(name):
    n = name.strip()
    for suf in [" County", " Parish", " Borough", " Census Area", " Municipio",
                " Municipality", " city"]:
        if n.endswith(suf) and len(n) > len(suf):
            return n[: -len(suf)].strip()
    return n


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def ensure_raw(fname, url):
    """data/raw 不入库，缺失时按官方 URL 重新下载，保证任何人可复现。"""
    path = os.path.join(RAW, fname)
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    os.makedirs(RAW, exist_ok=True)
    sys.stdout.write("downloading %s ...\n" % url)
    with urllib.request.urlopen(url, timeout=300) as resp, open(path, "wb") as out:
        while True:
            block = resp.read(1 << 20)
            if not block:
                break
            out.write(block)
    return path


def read_rel(fname, id_field_index=1, land_part_index=16):
    """读取关系表，返回 {zcta: [ (areaLandPart, lineNo, row), ... ]}。

    只保留 GEOID_ZCTA5_20 非空的行——文件里同时存在「place 侧独有」的行
    （ZCTA 列为空），那类行表示该 place 面积不在任何 ZCTA 内，对我们无用。
    """
    path = os.path.join(RAW, fname)
    out = {}
    rows = 0
    used = 0
    with io.open(path, encoding="utf-8-sig", newline="") as f:
        header = f.readline().rstrip("\r\n").split("|")
        for line_no, line in enumerate(f, start=2):
            rows += 1
            row = line.rstrip("\r\n").split("|")
            zcta = row[id_field_index].strip()
            if not zcta:
                continue
            try:
                land = int(row[land_part_index] or 0)
            except ValueError:
                land = 0
            used += 1
            out.setdefault(zcta, []).append((land, line_no, row))
    return out, rows, used, len(header)


def main():
    os.makedirs(BUILD, exist_ok=True)
    os.makedirs(os.path.join(BUILD, "addr"), exist_ok=True)

    ensure_raw(PLACE_REL, PLACE_URL)
    ensure_raw(COUNTY_REL, COUNTY_URL)

    place, place_rows, place_used, _ = read_rel(PLACE_REL)
    county, county_rows, county_used, _ = read_rel(COUNTY_REL)

    zctas = sorted(set(county) | set(place))
    chunks = {}
    excluded_territory = 0
    excluded_nocounty = 0
    city_from_place = 0
    city_from_county = 0

    for zcta in zctas:
        crows = county.get(zcta)
        if not crows:
            excluded_nocounty += 1
            continue
        land, county_line, crow = max(crows, key=lambda t: t[0])
        county_geoid = crow[9].strip()
        state_fips = county_geoid[:2]
        if state_fips not in STATE_BY_FIPS:
            excluded_territory += 1
            continue
        abbr, _name = STATE_BY_FIPS[state_fips]
        county_name = clean_county(crow[10])

        # 只认 place 列非空、且与该 ZCTA 所属州一致的行。GEOID_PLACE_20 为空表示该
        # ZCTA 面积不落在任何 place 内；跨州 place 会与州名矛盾，同样不采用。
        # 这两种情况都退化为县名充当城市名，并在 manifest 的 note 里写明。
        prows = [p for p in (place.get(zcta) or [])
                 if p[2][9].strip() and p[2][10].strip()
                 and p[2][9].strip()[:2] == state_fips]
        if prows:
            _, place_line, prow = max(prows, key=lambda t: t[0])
            city = clean_place(prow[10])
            city_from_place += 1
        else:
            place_line = 0
            city = county_name
            city_from_county += 1

        rec = [zcta, city, abbr, county_name, place_line, county_line]
        chunks.setdefault(state_fips, []).append(rec)

    total = 0
    states_out = []
    for fips, abbr, name in STATES:
        rows = chunks.get(fips, [])
        rows.sort(key=lambda r: r[0])
        total += len(rows)
        with io.open(os.path.join(BUILD, "addr", fips + ".json"), "w", encoding="utf-8") as f:
            json.dump({"n": len(rows), "rows": rows}, f, ensure_ascii=False, separators=(",", ":"))
        states_out.append({
            "c": fips, "abbr": abbr, "name": name, "n": len(rows),
            "sample": rows[0] if rows else None,
        })

    def entry(fname, title, note):
        p = os.path.join(RAW, fname)
        return {
            "file": fname,
            "title": title,
            "url": REL_LANDING,
            "download": PLACE_URL if fname == PLACE_REL else COUNTY_URL,
            "license": "U.S. Census Bureau 公开数据（美国联邦政府作品，公共领域）",
            "note": note,
            "bytes": os.path.getsize(p),
            "sha256": sha256_file(p),
            "rows": place_rows if fname == PLACE_REL else county_rows,
            "used_rows": place_used if fname == PLACE_REL else county_used,
            "built_at": "2026-12-27",
        }

    manifest = [
        entry(PLACE_REL, "2020 ZCTA5 × Place 关系表（全国）",
              "竖线分隔，UTF-8，含表头。行号为物理行（表头算第 1 行）；"
              "GEOID_ZCTA5_20 为空的行表示该 place 面积不落在任何 ZCTA 内，构建时跳过。"
              "城市名取同州内 AREALAND_PART 最大的 place，并去掉 city/town/CDP 等法定后缀；"
              "若该 ZCTA 不落在同州的任何 place 内（多为乡村或跨州 ZCTA，"
              "GEOID_PLACE_20 为空或州前缀不一致），则用所属县名代替，记录里 place 行号记为 0。"),
        entry(COUNTY_REL, "2020 ZCTA5 × County 关系表（全国）",
              "竖线分隔，UTF-8，含表头。行号为物理行。"
              "州与县取 AREALAND_PART 最大的县（GEOID_COUNTY_20 前 2 位即州 FIPS）。"),
        {
            "file": "data/curated/*.json",
            "title": "策展人名与街区素材（姓氏・男女名・街道名・州区号）",
            "url": "",
            "download": "",
            "license": "运营者手工整理（见 data/curated/README.md）",
            "note": "电话号码使用北美保留的虚构号段 555-0100～555-0199，不对应真实线路。",
            "bytes": sum(
                os.path.getsize(os.path.join(CURATED, n))
                for n in os.listdir(CURATED) if n.endswith(".json")
            ),
            "sha256": "",
            "rows": None,
            "built_at": "2026-12-27",
        },
    ]

    with io.open(os.path.join(BUILD, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)

    with io.open(os.path.join(BUILD, "states.json"), "w", encoding="utf-8") as f:
        json.dump(states_out, f, ensure_ascii=False, separators=(",", ":"))

    names = {
        "surnames": json.load(io.open(os.path.join(CURATED, "surnames.json"), encoding="utf-8")),
        "male": json.load(io.open(os.path.join(CURATED, "given_male.json"), encoding="utf-8")),
        "female": json.load(io.open(os.path.join(CURATED, "given_female.json"), encoding="utf-8")),
    }
    with io.open(os.path.join(BUILD, "names.json"), "w", encoding="utf-8") as f:
        json.dump(names, f, ensure_ascii=False, separators=(",", ":"))

    streets = json.load(io.open(os.path.join(CURATED, "streets.json"), encoding="utf-8"))
    with io.open(os.path.join(BUILD, "streets.json"), "w", encoding="utf-8") as f:
        json.dump(streets, f, ensure_ascii=False, separators=(",", ":"))

    sys.stdout.write(
        "zcta=%d kept=%d excluded_territory=%d excluded_nocounty=%d city_from_place=%d city_from_county=%d\n"
        % (len(zctas), total, excluded_territory, excluded_nocounty, city_from_place, city_from_county)
    )


if __name__ == "__main__":
    main()
