"""Dựng mọi màn: tools/out (font cục bộ, để chụp) và thư mục gói ../screens (font CDN). python3 build.py [S05 S16 ...]"""
import importlib, json, os, shutil, sys
TOOLS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, TOOLS)
import kit
import parts
MODS = ['s_home', 's_auth', 's_study', 's_decks', 's_exams', 's_stories', 's_classes', 's_me', 's_teach']
for m in MODS:
    if os.path.exists(os.path.join(TOOLS, f'{m}.py')):
        importlib.import_module(m)
only = set(sys.argv[1:])
OUT, PACK = os.path.join(TOOLS, 'out'), os.path.dirname(TOOLS)
for d in (f'{OUT}/screens', f'{OUT}/img', f'{PACK}/screens', f'{PACK}/img'):
    os.makedirs(d, exist_ok=True)
for f in os.listdir(f'{PACK}/img'):
    if f.endswith('.png'):
        shutil.copy(f'{PACK}/img/{f}', f'{OUT}/img/{f}')
man = []
for s in kit.SCREENS:
    meta = {k: v for k, v in s.items() if k != 'fn'}
    man.append(meta)
    if only and s['id'] not in only:
        continue
    # Every block and element named with data-part for the SP suite (parts.py); only the attribute is added.
    body = parts.add_parts(s['fn']())
    title = f"{s['id']} {s['name']} ({s['route']})"
    for portable, root in ((False, OUT), (True, PACK)):
        open(f"{root}/screens/{s['id']}.html", 'w').write(kit.html(title, body, portable))
        dark = body.replace('<div class="app ', '<div class="app dark ', 1)
        open(f"{root}/screens/{s['id']}-dark.html", 'w').write(kit.html(title + ' tối', dark, portable))
json.dump(man, open(f'{OUT}/manifest.json', 'w'), ensure_ascii=False, indent=1)
print(len(man), 'screens;', 'built', len(only) if only else 'all')
