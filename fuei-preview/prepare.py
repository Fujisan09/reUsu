"""Publish a chooser and two full-window viewers. No site files are downloaded or mirrored."""
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
OUT = Path('public')
BASE = "https://fujisan09.github.io/reUsu/fuei/"
PREVIEWS = [
    ("1","鉄を組む。機械を守る。", "https://hiroshima-plant-works.fujisan09.chatgpt.site/", "#091a2b"),
    ("2","手をかけて、また動かす。", "https://fuei-atelier.fujisan09.chatgpt.site/", "#fafaf8"),
]

SUBPAGES = {
    "": "",
    "pump-overhaul/": "ポンプ整備・オーバーホール",
    "plant-maintenance/": "プラント保全・機械整備",
    "steel-fabrication/": "架台製作・製缶溶接",
    "equipment-installation/": "重量物の撤去・据付",
    "fax/": "FAX相談用紙",
}

def page(key, label, source, color, path):
    url = f"{BASE}{key}/{path}"
    title = f"藤栄工業｜第{key}案　{SUBPAGES[path] or label}"
    target = source + ('fax.pdf' if path == 'fax/' else path)
    code = (HERE/'relay.js').read_text(encoding='utf-8') if path != 'fax/' else ''
    return f'''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="{color}">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>{title}</title>
<meta name="description" content="藤栄工業のホームページ確認用ページです。">
<link rel="canonical" href="{url}">
<link rel="icon" href="{source}mark.svg">
<meta property="og:type" content="website">
<meta property="og:locale" content="ja_JP">
<meta property="og:title" content="{title}">
<meta property="og:url" content="{url}">
<meta property="og:description" content="藤栄工業のホームページ確認用ページです。">
<style>
html,body{{padding:0;margin:0;width:100%;height:100%;overflow:hidden;background:{color}}}
iframe{{border:none;display:block;position:absolute;inset:0;width:100%;height:100%;min-width:0}}
</style>
<script>{code}</script>
</head>
<body><iframe id="site" title="{title}" src="{target}" referrerpolicy="no-referrer" allowfullscreen allow="web-share; clipboard-write"></iframe></body>
</html>
'''

def prepare(mode):
    if mode not in {'preview','remove'}:
        raise ValueError('Unknown publication type')
    OUT.mkdir(exist_ok=False)
    (OUT/'robots.txt').write_text("User-agent: *\nDisallow: /\n",encoding='utf-8')
    (OUT/'404.html').write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ページが見つかりません</title><body style="font:16px/2 sans-serif;text-align:center;padding:18vh 14px">このページは現在公開されていません。</body></html>',encoding='utf-8')
    if mode == 'remove':
        return
    root = OUT/'fuei'
    root.mkdir()
    choose = (HERE/'choose.html').read_text(encoding='utf-8')
    for key,label,src,color in PREVIEWS:
        for path in SUBPAGES:
            folder = root/key/path
            folder.mkdir(parents=True, exist_ok=True)
            (folder/'index.html').write_text(page(key,label,src,color,path),encoding='utf-8')
        for rel in ('img/weld.webp','img/hands.webp','mark.svg'):
            choose=choose.replace(f'src="{key}/{rel}"',f'src="{src}{rel}"')
    (root/'index.html').write_text(choose,encoding='utf-8')
    print('Ready: linked review pages; no contact data or copies of source materials.')

if __name__=='__main__':
    prepare(sys.argv[1])
