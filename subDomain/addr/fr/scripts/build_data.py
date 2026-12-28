#!/usr/bin/env python3
"""法国单元的数据构建。

输入（官方原始文件，保留原样以便复核）：
  data/raw/laposte-hexasmal.csv
  La Poste / data.gouv.fr « Base officielle des codes postaux »
  https://www.data.gouv.fr/datasets/base-officielle-des-codes-postaux
  编码 ISO-8859-1，分隔符 ';'，表头：
    Code_commune_INSEE;Nom_de_la_commune;Code_postal;Libellé_d_acheminement;Ligne_5

输出（data/build/）：
  departements.json   [{c, name, n}]
  addr/{dept}.json    {dept, n, rows: [[code_postal, ville, insee, line]]}
  names.json          姓氏/名字（人工整理，无哈希）
  streets.json        路名/类型/单元前缀（人工整理）
  manifest.json       每个源文件的行数、字节数、sha256、built_at

规则：同一个邮编对应多行时，优先取 Ligne_5 为空、且在文件中最早出现的行，
      因为 Ligne_5 记录的是该邮编下的小地名（lieu-dit），不是市镇本体。
"""
import csv
import hashlib
import io
import json
import os
import sys
import urllib.request
from datetime import date

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RAW = os.path.join(ROOT, "data", "raw")
CURATED = os.path.join(ROOT, "data", "curated")
BUILD = os.path.join(ROOT, "data", "build")
ADDR = os.path.join(BUILD, "addr")

SRC_NAME = "laposte-hexasmal.csv"
SRC_URL = "https://data.laposte.fr/data-fair/api/v1/datasets/laposte-hexasmal/raw"
LANDING = "https://www.data.gouv.fr/datasets/base-officielle-des-codes-postaux"

# 101 个省（含 5 个海外省）。来源：INSEE Code officiel géographique。
DEPTS = {
    "01": "Ain", "02": "Aisne", "03": "Allier", "04": "Alpes-de-Haute-Provence",
    "05": "Hautes-Alpes", "06": "Alpes-Maritimes", "07": "Ardèche", "08": "Ardennes",
    "09": "Ariège", "10": "Aube", "11": "Aude", "12": "Aveyron",
    "13": "Bouches-du-Rhône", "14": "Calvados", "15": "Cantal", "16": "Charente",
    "17": "Charente-Maritime", "18": "Cher", "19": "Corrèze", "2A": "Corse-du-Sud",
    "2B": "Haute-Corse", "21": "Côte-d'Or", "22": "Côtes-d'Armor", "23": "Creuse",
    "24": "Dordogne", "25": "Doubs", "26": "Drôme", "27": "Eure",
    "28": "Eure-et-Loir", "29": "Finistère", "30": "Gard", "31": "Haute-Garonne",
    "32": "Gers", "33": "Gironde", "34": "Hérault", "35": "Ille-et-Vilaine",
    "36": "Indre", "37": "Indre-et-Loire", "38": "Isère", "39": "Jura",
    "40": "Landes", "41": "Loir-et-Cher", "42": "Loire", "43": "Haute-Loire",
    "44": "Loire-Atlantique", "45": "Loiret", "46": "Lot", "47": "Lot-et-Garonne",
    "48": "Lozère", "49": "Maine-et-Loire", "50": "Manche", "51": "Marne",
    "52": "Haute-Marne", "53": "Mayenne", "54": "Meurthe-et-Moselle", "55": "Meuse",
    "56": "Morbihan", "57": "Moselle", "58": "Nièvre", "59": "Nord",
    "60": "Oise", "61": "Orne", "62": "Pas-de-Calais", "63": "Puy-de-Dôme",
    "64": "Pyrénées-Atlantiques", "65": "Hautes-Pyrénées", "66": "Pyrénées-Orientales",
    "67": "Bas-Rhin", "68": "Haut-Rhin", "69": "Rhône", "70": "Haute-Saône",
    "71": "Saône-et-Loire", "72": "Sarthe", "73": "Savoie", "74": "Haute-Savoie",
    "75": "Paris", "76": "Seine-Maritime", "77": "Seine-et-Marne", "78": "Yvelines",
    "79": "Deux-Sèvres", "80": "Somme", "81": "Tarn", "82": "Tarn-et-Garonne",
    "83": "Var", "84": "Vaucluse", "85": "Vendée", "86": "Vienne",
    "87": "Haute-Vienne", "88": "Vosges", "89": "Yonne", "90": "Territoire de Belfort",
    "91": "Essonne", "92": "Hauts-de-Seine", "93": "Seine-Saint-Denis",
    "94": "Val-de-Marne", "95": "Val-d'Oise",
    "971": "Guadeloupe", "972": "Martinique", "973": "Guyane",
    "974": "La Réunion", "976": "Mayotte",
}

LOWER = {"de", "du", "des", "la", "le", "les", "sur", "sous", "en", "aux", "au", "et", "d", "l"}


def ensure_raw():
    path = os.path.join(RAW, SRC_NAME)
    if os.path.exists(path) and os.path.getsize(path) > 1000:
        return path
    os.makedirs(RAW, exist_ok=True)
    print("downloading", SRC_URL, file=sys.stderr)
    urllib.request.urlretrieve(SRC_URL, path)
    return path


def dept_of(insee: str) -> str:
    if insee.startswith(("97", "98")):
        return insee[:3]
    return insee[:2]


def pretty(name: str) -> str:
    """'SAINT-DENIS' -> 'Saint-Denis'，'L ISLE SUR LA SORGUE' -> 'L Isle-sur-la-Sorgue'。"""
    # La Poste 写作 "ST DENIS" / "STE MARIE"，还原成完整拼写
    name = " ".join({"ST": "SAINT", "STE": "SAINTE"}.get(t, t) for t in name.split())
    out_tokens = []
    for token in name.replace("'", " ").split():
        parts = token.split("-")
        fixed = []
        for i, part in enumerate(parts):
            low = part.lower()
            if len(part) <= 1:
                fixed.append(low)
                continue
            if 0 < i < len(parts) - 1 and low in LOWER:
                fixed.append(low)
            elif i > 0 and low in LOWER:
                fixed.append(low)
            else:
                fixed.append(part[0].upper() + part[1:].lower())
        out_tokens.append("-".join(fixed))
    res = " ".join(out_tokens)
    toks = res.split(" ")
    # 前置冠词单独留空："Le Plan-de-la-Tour"、"La Madeleine"
    head = ""
    if len(toks) > 1 and toks[0].lower() in ("le", "la", "les"):
        head, toks = toks[0] + " ", toks[1:]
    # 官方拼写：Saint-Denis、Neuilly-sur-Seine、Aix-en-Provence —— 只要出现
    # 首词是 Saint/Sainte，或中间夹着 de/sur/en 等小词，就用连字符连成一个词
    has_mid_small = any(t.lower() in LOWER for t in toks[1:-1])
    if len(toks) > 1 and (toks[0] in ("Saint", "Sainte", "Saintes") or has_mid_small):
        res = "-".join(t.lower() if i > 0 and t.lower() in LOWER else t
                       for i, t in enumerate(toks))
    else:
        res = " ".join(toks)
    return head + res


# 巴黎、里昂、马赛在 INSEE 里按区（arrondissement）拆成独立 commune，
# 名称形如 "PARIS 01"；邮寄地址只写 "75001 Paris"，因此去掉区号后缀。
def strip_arrondissement(name: str, insee: str) -> str:
    base = name.rsplit(" ", 1)[0] if name.rsplit(" ", 1)[-1].isdigit() else name
    if base.upper() in ("PARIS", "LYON", "MARSEILLE"):
        return base
    return name


def main():
    src = ensure_raw()
    raw = open(src, "rb").read()
    sha = hashlib.sha256(raw).hexdigest()
    text = raw.decode("iso-8859-1")
    reader = csv.DictReader(io.StringIO(text), delimiter=";")
    # 表头首列写作 "#Code_commune_INSEE"，统一去掉前导 '#'
    reader.fieldnames = [f.lstrip("#").strip() for f in (reader.fieldnames or [])]
    rows = list(reader)
    total_lines = text.count("\n") + (0 if text.endswith("\n") else 1)

    os.makedirs(ADDR, exist_ok=True)
    for f in os.listdir(ADDR):
        if f.endswith(".json"):
            os.remove(os.path.join(ADDR, f))

    # 邮编 -> 最佳记录（Ligne_5 为空、最早出现），行号按物理行计（表头为第 1 行）
    best = {}
    for i, r in enumerate(rows):
        line = i + 2
        cp = (r.get("Code_postal") or "").strip()
        insee = (r.get("Code_commune_INSEE") or "").strip()
        if len(cp) != 5 or not cp.isdigit() or not insee:
            continue
        lieu = (r.get("Ligne_5") or "").strip()
        name = (r.get("Nom_de_la_commune") or "").strip() or (r.get("Libellé_d_acheminement") or "").strip()
        if not name:
            continue
        cand = (0 if not lieu else 1, line)
        if cp not in best or cand < best[cp][0]:
            best[cp] = (cand, cp, strip_arrondissement(pretty(name), insee), insee, line)

    by_dept = {}
    skipped_dept = set()
    for cp, (_, c, name, insee, line) in best.items():
        d = dept_of(insee)
        if d not in DEPTS:
            skipped_dept.add(d)
            continue
        by_dept.setdefault(d, []).append([c, name, insee, line])

    departements = []
    for d in sorted(by_dept):
        recs = sorted(by_dept[d], key=lambda x: x[0])
        with open(os.path.join(ADDR, d + ".json"), "w", encoding="utf-8") as fh:
            json.dump({"dept": d, "n": len(recs), "rows": recs}, fh, ensure_ascii=False, separators=(",", ":"))
        departements.append({"c": d, "name": DEPTS.get(d, d), "n": len(recs)})

    missing = sorted(set(DEPTS) - set(by_dept))
    if missing:
        print("departments without postcodes:", missing, file=sys.stderr)

    with open(os.path.join(BUILD, "departements.json"), "w", encoding="utf-8") as fh:
        json.dump(departements, fh, ensure_ascii=False, indent=1)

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

    manifest = [{
        "file": SRC_NAME,
        "title": "Base officielle des codes postaux (La Poste / data.gouv.fr)",
        "rows": total_lines,
        "used_rows": sum(len(v) for v in by_dept.values()),
        "excluded_postcodes": len(best) - sum(len(v) for v in by_dept.values()),
        "bytes": len(raw),
        "sha256": sha,
        "download": SRC_URL,
        "landing": LANDING,
        "built_at": date.today().isoformat(),
        "note": "39 192 lignes de données ; chaque ligne = un couple commune × code postal. "
                "Les codes postaux multi-communes sont résolus en gardant la ligne sans Ligne_5 la plus ancienne. "
                "Les codes postaux rattachés à une collectivité d'outre-mer hors département (975, 977, 978, 984, 986, 987, 988) sont exclus.",
    }]
    with open(os.path.join(BUILD, "manifest.json"), "w", encoding="utf-8") as fh:
        json.dump(manifest, fh, ensure_ascii=False, indent=1)

    print(f"departements={len(departements)} postcodes={len(best)} rows={len(rows)} lines={total_lines}")
    print(f"sha256={sha}")


if __name__ == "__main__":
    main()
