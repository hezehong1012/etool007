"""下载 etool007 用到的公开原始数据到 data/raw/。

用法：python scripts\\fetch_raw.py
每个数据集的来源、许可、抓取时间见 docs\\数据来源.md，构建后写入 data/manifest.json。
"""
import os
import time
import urllib.request
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "data", "raw")

HEADERS = {"User-Agent": "etool007-etl/1.0 (+https://etool007.com/about)"}

# (文件名, URL, 超时秒)
FILES = [
    # ISO 3166 / 货币 / 时区 / 域名 / 首都等国家元数据（datasets/country-codes，PDDL）
    ("country-codes.csv",
     "https://cdn.jsdelivr.net/gh/datasets/country-codes@master/data/country-codes.csv", 120),
    # IANA 根域 TLD 列表
    ("tlds-alpha-by-domain.txt", "https://data.iana.org/TLD/tlds-alpha-by-domain.txt", 60),
    # 机场代码（datasets/airport-codes，源自 OurAirports，公有领域）
    ("airport-codes.csv",
     "https://cdn.jsdelivr.net/gh/datasets/airport-codes@master/data/airport-codes.csv", 180),
]

# GeoNames 邮编库（CC BY 4.0）：下载 zip 后解压出同名 txt
GEO_ZIPS = [
    ("US", "https://download.geonames.org/export/zip/US.zip"),
    ("CA", "https://download.geonames.org/export/zip/CA.zip"),
    ("GB", "https://download.geonames.org/export/zip/GB.zip"),
]


def fetch(name, url, timeout):
    dest = os.path.join(RAW, name)
    t0 = time.time()
    req = urllib.request.Request(url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as r, open(dest, "wb") as f:
        f.write(r.read())
    print(f"{name:26s} {os.path.getsize(dest):>11d}B {time.time()-t0:6.1f}s")
    return dest


def main():
    os.makedirs(RAW, exist_ok=True)
    for name, url, timeout in FILES:
        try:
            fetch(name, url, timeout)
        except Exception as e:  # noqa: BLE001
            print(f"{name:26s} FAIL {type(e).__name__}: {e}")

    for code, url in GEO_ZIPS:
        zip_name = f"{code}.zip"
        try:
            path = fetch(zip_name, url, 300)
            with zipfile.ZipFile(path) as z:
                member = f"{code}.txt"
                target = os.path.join(RAW, member)
                with z.open(member) as src, open(target, "wb") as out:
                    out.write(src.read())
            os.remove(path)
            print(f"{code+'.txt':26s} {os.path.getsize(target):>11d}B (unzipped)")
        except Exception as e:  # noqa: BLE001
            print(f"{code+'.txt':26s} FAIL {type(e).__name__}: {e}")


if __name__ == "__main__":
    main()
