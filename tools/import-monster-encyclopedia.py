#!/usr/bin/env python3
"""Generate the RO reference encyclopedia from the pinned public databases.

SPDX-License-Identifier: GPL-3.0-or-later
"""
import argparse
import json
from pathlib import Path
from urllib.request import urlopen

import yaml

ROOT = Path(__file__).resolve().parent.parent
RATHENA = "1c3305835acb7387463b9e1395c2b58082bc8a1b"
PANDAS = "292be125d3ad516dc20f4e183a3ab80a0fb918d5"
SOURCES = {"rathena": ("rathena/rathena", RATHENA), "pandas": ("PandasWS/Pandas", PANDAS)}
NAME_PATH = "tools/python/db/zh-tw"


def read(project, file, cache):
    repository, revision = SOURCES[project]
    if cache is not None:
        return (cache / project / file).read_bytes().decode("utf-8-sig")
    with urlopen(f"https://raw.githubusercontent.com/{repository}/{revision}/{file}", timeout=45) as response:
        return response.read().decode("utf-8-sig")


def body(file, cache):
    return yaml.load(read("rathena", file, cache), Loader=yaml.CSafeLoader)["Body"]


def translations(file, cache):
    rows = read("pandas", f"{NAME_PATH}/{file}name.txt", cache).splitlines()
    names = {}
    for row in rows:
        identifier, separator, name = row.partition(",")
        if separator and identifier.isdecimal() and name.strip():
            names.setdefault(int(identifier), name.strip())
    return names


def build(edition, monster_names, item_names, cache):
    rows = body(f"db/{edition}/mob_db.yml", cache)
    item_records = {}
    for group in ("equip", "etc", "usable"):
        for record in body(f"db/{edition}/item_db_{group}.yml", cache):
            key = record["AegisName"].casefold()
            if key in item_records:
                raise ValueError(f"{edition}: duplicate item key {key}")
            item_records[key] = record
    items = {}

    def drop(row, denominator):
        record = item_records[row["Item"].casefold()]
        identifier = record["Id"]
        rate = row["Rate"]
        if not isinstance(rate, int) or not 0 <= rate <= denominator:
            raise ValueError(f"{edition}: invalid drop rate {row}")
        items[identifier] = {
            "name": item_names.get(identifier, record["Name"]),
            "english": record["Name"],
        }
        data = {"item": identifier, "rate": rate}
        if row.get("StealProtected"):
            data["protected"] = True
        if row.get("RandomOptionGroup"):
            data["option"] = row["RandomOptionGroup"]
        return data

    specific = {}
    if edition == "re":
        for row in body("db/re/map_drops.yml", cache):
            map_name = row["Map"]
            for record in row.get("SpecificDrops", []):
                monster_maps = specific.setdefault(record["Monster"].casefold(), {})
                if map_name in monster_maps:
                    raise ValueError(f"Duplicate monster loot for {map_name}: {record['Monster']}")
                monster_maps[map_name] = [drop(item, 100000) for item in record["Drops"]]

    monsters = []
    ids = set()
    for row in rows:
        identifier = row["Id"]
        if identifier in ids:
            raise ValueError(f"{edition}: duplicate monster ID {identifier}")
        ids.add(identifier)
        english = row["Name"]
        monster = {
            "id": identifier,
            "name": monster_names.get(identifier, english),
            "english": english,
            "code": row["AegisName"],
            "level": row.get("Level", 1),
            "hp": row.get("Hp", 1),
            "baseExp": row.get("BaseExp", 0),
            "jobExp": row.get("JobExp", 0),
            "race": row.get("Race", "Formless"),
            "size": row.get("Size", "Small"),
            "element": row.get("Element", "Neutral"),
            "elementLevel": row.get("ElementLevel", 1),
            "rank": "Mvp" if row.get("Modes", {}).get("Mvp") else row.get("Class", "Normal"),
        }
        for source, key in (("Drops", "drops"), ("MvpDrops", "mvpDrops")):
            if row.get(source):
                monster[key] = [drop(item, 10000) for item in row[source]]
        map_drops = specific.pop(monster["code"].casefold(), None)
        if map_drops:
            monster["mapDrops"] = map_drops
        monsters.append(monster)
    if specific:
        raise ValueError(f"Unknown monster keys in map drops: {sorted(specific)}")
    return {
        "edition": edition,
        "monsters": sorted(monsters, key=lambda row: row["id"]),
        "items": dict(sorted(items.items())),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, help="Use already downloaded source files")
    args = parser.parse_args()
    names = [translations(kind, args.source_dir) for kind in ("mob", "item")]
    output = ROOT / "data" / "monsters"
    output.mkdir(parents=True, exist_ok=True)
    for edition in ("re", "pre-re"):
        data = build(edition, *names, args.source_dir)
        target = output / f"{edition}.json"
        def compact(value):
            return json.dumps(value, ensure_ascii=False, separators=(",", ":"))

        # One row per line makes source updates reviewable without inflating the download.
        sections = ',\n'.join(compact(monster) for monster in data["monsters"])
        items = ',\n'.join(f'{compact(str(key))}:{compact(item)}' for key, item in data["items"].items())
        target.write_text(
            '{\n"edition":'+compact(edition)+',\n"monsters":[\n'+sections+'\n],\n'
            '"items":{\n'+items+'\n}\n}\n', encoding="utf-8"
        )
        print(edition, len(data["monsters"]), "monsters", len(data["items"]), "items")


if __name__ == "__main__":
    main()
