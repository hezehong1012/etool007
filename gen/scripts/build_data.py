"""日本住所生成器 —— 数据构建。

输入（data/raw，官方文件，cp932 编码）：
- ken/KEN_ALL.CSV  日本郵便「読み仮名（促音・拗音小書き）」全国一括，124,845 行
- rome/KEN_ALL_ROME.CSV 日本郵便「ローマ字表記」全国一括，124,840 行

输出（data/build，随站点发布）：
- addr/{都道府県コード}.json  按都道府県分片的地址记录，每条保留官方文件物理行号
- prefectures.json  47 都道府県索引（计数 + 首条样本）
- names.json  策展姓名（含构建时生成的罗马字）
- manifest.json 全部数据集的出处、下载地址、sha256、行数、许可、抓取日期

清洗规则（与 data/curated/README.md 及 sources 页一致）：
- 町名「以下に掲載がない場合」整行排除（占位行，非真实町名）
- 町名括号「（…）」部分剥离（丁目范围/その他等），数字段由生成器自行产生
- 町名末尾「一円」剥离（表示村全域）
- 半角カナ→全角；罗马字优先用官方 rome 文件，缺失时留空
"""
import csv
import hashlib
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from jp_text import half_to_full, kana_to_romaji  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")
CURATED = os.path.join(ROOT, "data", "curated")
OUT = os.path.join(ROOT, "data", "build")

KEN_CSV = os.path.join(RAW, "ken", "KEN_ALL.CSV")
ROME_CSV = os.path.join(RAW, "rome", "KEN_ALL_ROME.CSV")

# 官方出处（页面与直链）
KEN_PAGE = "https://www.post.japanpost.jp/service/search/zipcode/download/kogaki-zip.html"
KEN_ZIP = "https://www.post.japanpost.jp/service/search/zipcode/download/kogaki/zip/ken_all.zip"
ROME_PAGE = "https://www.post.japanpost.jp/service/search/zipcode/download/roman-zip.html"
ROME_ZIP = "https://www.post.japanpost.jp/service/search/zipcode/download/roman/KEN_ALL_ROME.zip"

RETRIEVED = time.strftime("%Y-%m-%d")


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def write_json(rel, obj):
    path = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    return os.path.getsize(path)


def clean_town_kanji(town):
    """剥离括号与「一円」后缀，返回用于展示的町名。"""
    t = town.split("（", 1)[0]
    if t.endswith("一円"):
        t = t[: -2]
    return t.strip()


def clean_town_kana(town):
    t = town.split("（", 1)[0]
    if t.endswith("イチエン"):
        t = t[: -4]
    return t.strip()


def clean_rome(town):
    """罗马字町名剥离括号与 ICHIEN 后缀。
    例 OODOORINISHI(1-19-CHOUME) -> OODOORINISHI；TOSHIMAMURA ICHIEN -> TOSHIMAMURA。"""
    t = town.split("(", 1)[0].strip()
    if t.endswith("ICHIEN"):
        t = t[: -6].strip()
    return t


def load_rome():
    """返回 (postal, townKanji) -> (prefRome, cityRome, townRome) 及 postal 级兜底。"""
    exact, by_postal = {}, {}
    with open(ROME_CSV, encoding="cp932", newline="") as f:
        for row in csv.reader(f):
            if len(row) < 7:
                continue
            postal, town = row[0], row[3]
            val = (row[4].strip(), row[5].strip(), clean_rome(row[6]))
            exact[(postal, town)] = val
            by_postal.setdefault(postal, val)
    return exact, by_postal


def build_addresses():
    rome_exact, rome_postal = load_rome()
    chunks = {}          # prefCode -> list[record]
    pref_meta = {}       # prefCode -> (prefKj, prefKn, prefRm)
    excluded = 0
    rome_missing = 0

    with open(KEN_CSV, encoding="cp932", newline="") as f:
        for line_no, row in enumerate(csv.reader(f), start=1):
            if len(row) < 9:
                continue
            town_raw = row[8]
            if town_raw == "以下に掲載がない場合":
                excluded += 1
                continue

            pref_code = row[0][:2]
            postal = row[2]
            pref_kj, city_kj = row[6], row[7]
            town_kj = clean_town_kanji(town_raw)
            pref_kn = half_to_full(row[3])
            city_kn = half_to_full(row[4])
            town_kn = clean_town_kana(half_to_full(row[5]))
            # 町名が「一円」のみの行（町名＝市名、全域を示す）は空町名として残す
            rome = rome_exact.get((postal, town_raw)) or rome_postal.get(postal)
            if not rome:
                rome_missing += 1
                rome = ("", "", "")
            pref_rm, city_rm, town_rm = rome

            pref_meta[pref_code] = (pref_kj, pref_kn, pref_rm)
            # 紧凑记录：[postal, city汉字, town汉字, city假名, town假名,
            #          city罗马, town罗马, 官方行号]
            chunks.setdefault(pref_code, []).append([
                postal, city_kj, town_kj, city_kn, town_kn,
                city_rm, town_rm, line_no,
            ])

    os.makedirs(os.path.join(OUT, "addr"), exist_ok=True)
    prefectures = []
    total_used = 0
    for code in sorted(chunks):
        rows = chunks[code]
        pref_kj, pref_kn, pref_rm = pref_meta[code]
        write_json(os.path.join("addr", f"{code}.json"), {
            "c": code, "pref": pref_kj, "kana": pref_kn, "rome": pref_rm,
            "n": len(rows), "rows": rows,
        })
        total_used += len(rows)
        prefectures.append({
            "c": code, "pref": pref_kj, "kana": pref_kn, "rome": pref_rm,
            "n": len(rows), "sample": rows[0],
        })

    write_json("prefectures.json", prefectures)
    stats = {
        "source_rows": excluded + total_used,
        "excluded": excluded,
        "used_rows": total_used,
        "rome_missing": rome_missing,
        "prefectures": len(prefectures),
    }
    return stats


def build_names():
    def load(name):
        with open(os.path.join(CURATED, name), encoding="utf-8") as f:
            data = json.load(f)
        return [{"k": x["k"], "h": x["h"], "r": kana_to_romaji(x["h"])} for x in data]

    names = {
        "surnames": load("surnames.json"),
        "male": load("given_male.json"),
        "female": load("given_female.json"),
    }
    size = write_json("names.json", names)
    return names, size


def build_manifest(stats, names, names_size):
    ken_h = sha256_file(KEN_CSV)
    rome_h = sha256_file(ROME_CSV)
    manifest = [
        {
            "file": "KEN_ALL.CSV",
            "title": "日本郵便 郵便番号データ（読み仮名・小書き）全国一括",
            "url": KEN_PAGE,
            "download": KEN_ZIP,
            "license": "日本郵便株式会社が公開する郵便番号データ（利用上の注意に従い利用）",
            "note": "CSV（可変長）、cp932、ヘッダーなし。行番号は物理行で、1 行目からレコード。",
            "bytes": os.path.getsize(KEN_CSV),
            "sha256": ken_h,
            "rows": stats["source_rows"],
            "used_rows": stats["used_rows"],
            "excluded_rows": stats["excluded"],
            "built_at": RETRIEVED,
        },
        {
            "file": "KEN_ALL_ROME.CSV",
            "title": "日本郵便 郵便番号データ（ローマ字表記）全国一括",
            "url": ROME_PAGE,
            "download": ROME_ZIP,
            "license": "日本郵便株式会社が公開する郵便番号データ（利用上の注意に従い利用）",
            "note": "ローマ字町名の括弧部分は除去して使用。",
            "bytes": os.path.getsize(ROME_CSV),
            "sha256": rome_h,
            "rows": 124840,
            "used_rows": stats["used_rows"],
            "built_at": RETRIEVED,
        },
        {
            "file": "data/curated/*.json",
            "title": "策展 日本人名リスト（名字・男性名・女性名）",
            "url": "https://www.post.japanpost.jp/zipcode/dl/kogaki-zip.html",
            "download": "",
            "license": "運営者が公開ランキングをもとに手工整理（data/curated/README.md）",
            "note": "ローマ字は仮名から決定論的に生成（scripts/jp_text.py）。",
            "bytes": names_size,
            "sha256": "",
            "rows": len(names["surnames"]) + len(names["male"]) + len(names["female"]),
            "built_at": RETRIEVED,
        },
    ]
    write_json("manifest.json", manifest)
    return manifest


def main():
    os.makedirs(OUT, exist_ok=True)
    print("addresses...")
    stats = build_addresses()
    print(f"  source {stats['source_rows']} rows, used {stats['used_rows']}, "
          f"excluded {stats['excluded']}, rome missing {stats['rome_missing']}")
    print("names...")
    names, names_size = build_names()
    print(f"  surnames {len(names['surnames'])}, male {len(names['male'])}, "
          f"female {len(names['female'])}")
    print("manifest...")
    build_manifest(stats, names, names_size)
    print("done -> data/build")


if __name__ == "__main__":
    main()
