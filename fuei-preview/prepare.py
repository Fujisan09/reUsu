"""Publish the selected company site without copying its contents to GitHub."""
from pathlib import Path
import sys
from html import escape

HERE = Path(__file__).resolve().parent
OUT = Path('public')
BASE = 'https://fujisan09.github.io/reUsu/fuei/'
SOURCE = 'https://fuei-atelier.fujisan09.chatgpt.site/'
HOME_TITLE = '藤栄工業｜広島県福山市のポンプ整備・製缶溶接・重量物据付'
PAGES = {
    '': HOME_TITLE,
    'pump-overhaul/': 'ポンプ整備・オーバーホール｜藤栄工業',
    'plant-maintenance/': 'プラント保全・機械整備｜藤栄工業',
    'steel-fabrication/': '架台製作・製缶溶接｜藤栄工業',
    'equipment-installation/': '重量物の撤去・据付｜藤栄工業',
    'fax/': 'FAX相談用紙｜藤栄工業',
}

def site_page(path):
    title = escape(PAGES[path])
    canonical = BASE + ('2/' + path if path else '')
    target = SOURCE + ('fax.pdf' if path == 'fax/' else path)
    code = (HERE/'relay.js').read_text(encoding='utf-8') if path != 'fax/' else ''
    description = '広島県福山市の藤栄工業は、ポンプの分解整備、プラント保全、架台の製作・溶接、大型機器の据付に対応します。'
    return f'''<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="theme-color" content="#fafaf8">
<meta name="referrer" content="no-referrer">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>{title}</title>
<meta name="description" content="{description}">
<link rel="canonical" href="{canonical}">
<link rel="icon" href="{SOURCE}mark.svg">
<meta property="og:type" content="website">
<meta property="og:locale" content="ja_JP">
<meta property="og:site_name" content="藤栄工業">
<meta property="og:title" content="{title}">
<meta property="og:url" content="{canonical}">
<meta property="og:description" content="{description}">
<style>
html,body{{padding:0;margin:0;width:100%;height:100%;overflow:hidden;background:#fafaf8}}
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
    root = OUT / 'fuei'
    root.mkdir()
    (root/'index.html').write_text(site_page(''),encoding='utf-8')
    # Continue serving every previously shared link to the chosen design.
    for path in PAGES:
        folder = root / '2' / path
        folder.mkdir(parents=True, exist_ok=True)
        (folder/'index.html').write_text(site_page(path),encoding='utf-8')
    print('Ready: company homepage and six compatible links.')

if __name__=='__main__':
    prepare(sys.argv[1])
