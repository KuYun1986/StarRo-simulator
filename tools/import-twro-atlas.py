#!/usr/bin/env python3
"""Build the atlas from the cited TWRO item and skill snapshots (requires PyYAML)."""
import argparse
import csv
import json
import re
import runpy
from pathlib import Path

import yaml


ROOT = Path(__file__).resolve().parent.parent
ITEM_IMPORT = runpy.run_path(str(ROOT / 'tools/import-twro-equipment.py'))
TWRO = 'https://github.com/z2911902/ROItemSearchApp/tree/76badd6fef3c2cef1cbdc0bd74236ee5f5368542/data'
JOBS = 'https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/src/common/mmo.hpp'
JOB_LEVELS = 'https://github.com/rathena/rathena/blob/1c3305835acb7387463b9e1395c2b58082bc8a1b/db/re/job_exp.yml'

ITEM_CATEGORIES = {
    '恢復補給': r'藥水|藥草|恢復(?:\s*(?:HP|SP)|生命|魔力)|(?:HP|SP)\s*恢復|傷藥|回復量',
    '狀態輔助': r'狀態|變身|增加攻擊速度|移動速度|消除.*效果|屬性抵抗',
    '傳送復活': r'傳送|瞬間移動|復活|蝴蝶翅膀|蒼蠅翅膀',
    '箱子禮包': r'箱|禮包|福袋|轉蛋|開啟時.*取得|拆封',
    '強化附魔': r'精煉|附魔|打洞|鑑定|濃縮神之金屬|神之金屬|鋁原石',
    '寵物用品': r'寵物食物|捕捉|馴養|餵食|寵物用|寵物.*親密',
    '彈藥投擲': r'子彈|彈藥|箭矢|飛鏢|手榴彈|消耗型砲彈|毒藥瓶|投擲',
    '食物料理': r'料理|便當|飲料|果汁|麵包|蛋糕|冰淇淋|藥膳',
    '製作素材': r'製作材料|製作.*使用|合成材料|礦石|原石|原料|鋼鐵|結晶',
    '任務活動': r'活動用|任務.*道具|證明|兌換券|紀念',
    '技能卷軸': r'卷軸|技能書|學習技能',
}

# Localized display names and portrait families for playable job trees.
JOB_GROUPS = {
    'novice': {
        '初學者': 'Novice=初學者,Novice_High=進階初學者',
        '擴充': 'Supernovice=超級初學者,Super_Novice_E=超級初學者（擴充）',
        '四轉': 'Hyper_Novice=終極初學者',
    },
    'swordsman': {
        '一轉': 'Swordman=劍士,Swordman_High=進階劍士',
        '二轉': 'Knight=騎士,Crusader=十字軍',
        '進階二轉': 'Lord_Knight=騎士領主,Paladin=聖殿十字軍',
        '三轉': 'Rune_Knight=盧恩騎士,Royal_Guard=皇家禁衛隊',
        '四轉': 'Dragon_Knight=盧恩龍爵,Imperial_Guard=帝國聖衛軍',
    },
    'mage': {
        '一轉': 'Mage=魔法師,Mage_High=進階魔法師',
        '二轉': 'Wizard=巫師,Sage=賢者',
        '進階二轉': 'High_Wizard=超魔導師,Professor=智者',
        '三轉': 'Warlock=咒術士,Sorcerer=妖術師',
        '四轉': 'Arch_Mage=禁咒魔導士,Elemental_Master=元素支配者',
    },
    'archer': {
        '一轉': 'Archer=弓箭手,Archer_High=進階弓箭手',
        '二轉': 'Hunter=獵人,Bard=詩人,Dancer=舞孃',
        '進階二轉': 'Sniper=神射手,Clown=搞笑藝人,Gypsy=冷豔舞姬',
        '三轉': 'Ranger=遊俠,Minstrel=宮廷樂師,Wanderer=浪姬舞者',
        '四轉': 'Windhawk=風鷹狩獵者,Troubadour=天籟頌者,Trouvere=樂之舞靈',
    },
    'acolyte': {
        '一轉': 'Acolyte=服事,Acolyte_High=進階服事',
        '二轉': 'Priest=祭司,Monk=武僧',
        '進階二轉': 'High_Priest=神官,Champion=武術宗師',
        '三轉': 'Arch_Bishop=大主教,Sura=修羅',
        '四轉': 'Cardinal=樞機主教,Inquisitor=聖裁者',
    },
    'merchant': {
        '一轉': 'Merchant=商人,Merchant_High=進階商人',
        '二轉': 'Blacksmith=鐵匠,Alchemist=鍊金術士',
        '進階二轉': 'Whitesmith=神工匠,Creator=創造者',
        '三轉': 'Mechanic=機械工匠,Genetic=基因學者',
        '四轉': 'Meister=機甲神匠,Biolo=生命締造者',
    },
    'thief': {
        '一轉': 'Thief=盜賊,Thief_High=進階盜賊',
        '二轉': 'Assassin=刺客,Rogue=流氓',
        '進階二轉': 'Assassin_Cross=十字刺客,Stalker=神行太保',
        '三轉': 'Guillotine_Cross=十字斬首者,Shadow_Chaser=魅影追蹤者',
        '四轉': 'Shadow_Cross=十字影武,Abyss_Chaser=深淵追跡者',
    },
    'ninja': {
        '擴充': 'Ninja=忍者,Kagerou=影狼,Oboro=朧',
        '四轉': 'Shinkiro=月影忍者,Shiranui=疾風忍者',
    },
    'gunslinger': {
        '擴充': 'Gunslinger=神槍手,Rebellion=叛亂者',
        '四轉': 'Night_Watch=夜行使',
    },
    'taekwon': {
        '擴充': 'Taekwon=跆拳少年,Star_Gladiator=拳聖,Soul_Linker=悟靈士,Star_Emperor=拳皇,Soul_Reaper=獵靈士',
        '四轉': 'Sky_Emperor=天帝,Soul_Ascetic=契靈士',
    },
    'summoner': {
        '擴充': 'Summoner=召喚師',
        '四轉': 'Spirit_Handler=魂靈師',
    },
}


def strip_markup(raw):
    return re.sub(r'\^[0-9a-f]{6}', '', re.sub(r'\\(["\\])', r'\1', raw), flags=re.I).strip()


def item_atlas(input_path):
    items = []
    for item_id, (name, slots, _, costume, *_weapon), description in ITEM_IMPORT['item_records'](
            input_path.read_text(encoding='utf-8-sig')):
        if slots or costume:
            continue
        categories = [label for label, pattern in ITEM_CATEGORIES.items()
                      if re.search(pattern, name + '\n' + description, re.I)]
        items.append([int(item_id), name, categories or ['其他道具'], description])
    return {'source': TWRO, 'items': sorted(items)}


def job_ids(input_path):
    enum = input_path.read_text().split('enum e_job {', 1)[1].split('};', 1)[0]
    ids, last = {}, -1
    for key, assigned in re.findall(r'^\s*JOB_([A-Z0-9_]+)(?:\s*=\s*(\d+))?\s*,', enum, re.M):
        last = int(assigned) if assigned else last + 1
        ids[key] = last
    return ids


def skill_atlas(directory):
    jobs, trees, skills = {}, {}, {}
    ids = job_ids(directory / 'mmo.hpp')
    job_levels = {name: entry['MaxJobLevel'] for entry in yaml.safe_load((directory / 'job_exp.yml').read_text())['Body']
                  if 'MaxJobLevel' in entry for name, included in entry['Jobs'].items() if included}
    for family, groups in JOB_GROUPS.items():
        for stage, members in groups.items():
            for member in members.split(','):
                code, name = member.split('=')
                key = 'Super_Novice' if code == 'Supernovice' else code
                jobs[code] = {'id': ids[key.upper()], 'name': name, 'stage': stage, 'family': family,
                              'points': job_levels[key] - 1}
    for entry in yaml.safe_load((directory / 'skill_tree.yml').read_text())['Body']:
        name = entry['Job']
        if 'Baby' in name.split('_'):
            continue
        inherits = [key for key, allowed in (entry.get('Inherit') or {}).items()
                    if allowed and 'Baby' not in key.split('_')]
        tree = []
        for skill in entry.get('Tree') or []:
            requirements = [[r['Name'], r['Level']] for r in skill.get('Requires', []) if r['Level'] > 0]
            tree.append([skill['Name'], skill.get('MaxLevel', 0), requirements, bool(skill.get('Exclude')),
                         skill.get('BaseLevel', 0), skill.get('JobLevel', 0)])
        trees[name] = [inherits, tree]
    trees['Novice'][1] = [[code, level, [], True, 0, 0]
                          for code, level in [('NV_BASIC', 9), ('NV_FIRSTAID', 1), ('NV_TRICKDEAD', 1)]]
    used = {row[0] for _, tree in trees.values() for row in tree}
    used |= {needed for _, tree in trees.values() for row in tree for needed, _ in row[2]}
    with (directory / 'skillneme.csv').open(encoding='utf-8-sig', newline='') as csvfile:
        for row in csv.DictReader(csvfile):
            if row['Code'] in used and row['ID'].isdigit():
                skills[row['Code']] = [int(row['ID']), row['Name'], '', '']
    skill_descriptions = (directory / 'SkillDescript.lub').read_text(encoding='utf-8-sig')
    for code, block in re.findall(r'\[SKID\.(\w+)\]\s*=\s*\{([\s\S]*?)^\s*\},?', skill_descriptions, re.M):
        if code not in used:
            continue
        lines = [strip_markup(raw) for raw in ITEM_IMPORT['STRING'].findall(block)]
        if not lines:
            continue
        name = re.sub(r'\s*\([A-Za-z][^)]*\)$', '', lines[0]).strip()
        skill_id, old_name, _, _ = skills.get(code, [None, '', '', ''])
        lines = ['' if re.fullmatch(r'_+', line) else line for line in lines[1:]]
        skills[code] = [skill_id, name or old_name, '\n'.join(lines).strip(), old_name if old_name != name else '']
    return {'source': TWRO, 'idSource': JOBS, 'pointSource': JOB_LEVELS, 'jobs': jobs, 'trees': trees, 'skills': skills}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source_directory', type=Path)
    args = parser.parse_args()
    items = item_atlas(args.source_directory / 'iteminfo_new.lua')
    jobs = skill_atlas(args.source_directory)
    counts = {'items': len(items['items']), 'jobs': len(jobs['jobs']), 'skills': len(jobs['skills'])}
    for name, value in [('items', items), ('skills', jobs), ('counts', counts)]:
        (ROOT / 'data' / f'twro-atlas-{name}.json').write_text(
            json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    print(counts)


if __name__ == '__main__':
    main()
