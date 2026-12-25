#!/usr/bin/env python3
"""Build searchable equipment metadata and tooltips from a TWRO iteminfo_new.lua snapshot."""
import argparse
import json
import re
from pathlib import Path

SOURCE = 'https://github.com/z2911902/ROItemSearchApp/blob/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data/iteminfo_new.lua'
ROOT = Path(__file__).resolve().parent.parent
ITEM = re.compile(r'^\s*\[(\d+)\] = \{\r?\n([\s\S]*?)^\t\},?\r?$', re.M)
STRING = re.compile(r'"((?:[^"\\]|\\.)*)"')
WEAPONS = {
    '短劍', '單手劍', '雙手劍', '劍', '單手矛', '雙手矛', '矛', '單手斧', '雙手斧', '斧頭',
    '鈍器', '錘', '單手杖', '雙手杖', '手杖', '書', '書籍', '拳刃', '拳套', '弓', '鞭子', '樂器',
    '風魔飛鏢', '左輪手槍', '手槍', '來福槍', '霰彈槍', '格林機關槍', '格林機槍', '榴彈槍', '榴彈發射器'
}
WEAPON_TYPE_ALIASES = {
    '書籍': '書', '錘': '鈍器', '手槍': '左輪手槍',
    '格林機槍': '格林機關槍', '榴彈發射器': '榴彈槍'
}
ARMOR = {'鎧甲': '鎧甲', '披肩': '披肩', '盾牌': '盾牌', '靴子': '鞋子', '鞋子': '鞋子'}
SHADOW = {'鎧甲': '影子鎧甲', '手套': '影子手套', '武器': '影子手套', '盾牌': '影子盾牌', '神盾': '影子盾牌', '靴子': '影子鞋子',
          '鞋子': '影子鞋子', '戰靴': '影子鞋子', '耳環': '影子耳環', '墜子': '影子墜子'}


def field(lines, labels):
    pattern = re.compile(r'^(?:' + '|'.join(labels) + r')\s*[:：]\s*(.*?)(?:\s*(?:防禦|攻擊|重量|要求等級)\s*[:：]|$)')
    return next((match[1].strip() for line in lines if (match := pattern.match(line))), '')


def classify(name, series, position, unidentified):
    if series == '影子裝備' or unidentified.startswith('影子'):
        body_part = position.removeprefix('影子')
        if not body_part:
            body_part = next((part for part in SHADOW if name.endswith(part)), '')
        return [SHADOW[body_part]] if body_part in SHADOW else []
    if series in {'頭具', '頭盔', '服飾裝備', '服飾'}:
        parts = [f'頭{part}' for part in '上中下' if part in position]
        if position == '披肩':
            parts = ['披肩']
        return parts or (['頭上', '頭中', '頭下'] if series in {'頭具', '頭盔'} else [])
    if series == '卡片':
        return ['卡片']
    if series in {'飾品', '飾品(左)', '飾品(右)', '飾品（左）', '飾品（右）'} or unidentified == '飾品':
        return [f'飾品{side}' for side in '左右' if side in series] or ['飾品左', '飾品右']
    if series in ARMOR:
        return [ARMOR[series]]
    if series in WEAPONS or (not series and unidentified in WEAPONS):
        return ['武器']
    return [ARMOR[unidentified]] if not series and unidentified in ARMOR else []


def item_records(source):
    for item_id, body in ITEM.findall(source):
        name = re.search(r'^\s*identifiedDisplayName = "([^"\n]+)"', body, re.M)
        description = re.search(r'^\s*identifiedDescriptionName = \{([\s\S]*?)\},', body, re.M)
        if not name or not description:
            continue
        unidentified = re.search(r'^\s*unidentifiedDisplayName = "([^"\n]+)"', body, re.M)
        lines = [re.sub(r'\^[\da-f]{6}', '', re.sub(r'\\(["\\])', r'\1', value), flags=re.I).strip()
                 for value in STRING.findall(description[1])]
        lines = ['' if re.fullmatch(r'_+', line) else line for line in lines]
        series = field(lines, ('系列', '類型', '種類'))
        position = field(lines, ('位置',))
        base_name = unidentified[1] if unidentified else ''
        slots = classify(name[1], series, position, base_name)
        socket_count = re.search(r'^\s*slotCount = (\d+)', body, re.M)
        sockets = int(socket_count[1]) if socket_count else 0
        costume = series.startswith('服飾') or re.search(r'^\s*costume = true', body, re.M) is not None
        title = name[1].strip()
        if sockets and not re.search(r'\[\d+\]$', title):
            title += f' [{sockets}]'
        row = [title, slots, sockets, costume]
        if '武器' in slots:
            weapon_type = series or base_name
            if weapon_type in {'劍', '矛', '斧頭', '手杖'} and base_name in WEAPONS:
                weapon_type = base_name
            if weapon_type == '劍' and re.fullmatch(r'500\d{3}', item_id):
                weapon_type = '單手劍'
            row.append(WEAPON_TYPE_ALIASES.get(weapon_type, weapon_type))
        yield item_id, row, '\n'.join(lines).strip()


def records(source):
    return (record for record in item_records(source) if record[1][1])


def write_json(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('iteminfo', type=Path)
    args = parser.parse_args()
    rows, descriptions = {}, {}
    for item_id, row, text in records(args.iteminfo.read_text(encoding='utf-8-sig')):
        rows[item_id] = row
        descriptions[item_id] = text
    write_json(ROOT/'data/twro-equipment-index.json', {'source': SOURCE, 'items': rows})
    write_json(ROOT/'data/twro-equipment-descriptions.json', descriptions)
    print(f'{len(rows):,} equipment and card records')


if __name__ == '__main__':
    main()
