"""Assemble the official static site for the existing manual GitHub Pages deployment."""
from pathlib import Path
from html import escape
from urllib.parse import unquote, urljoin
from xml.etree import ElementTree as ET
from zipfile import ZipFile
import json
import re
import shutil
import sys

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'website'
BASE = 'https://fujisan09.github.io/reUsu/fuei/'
OUT = Path('public')
SITE = OUT / 'fuei'
SLUGS = ('', 'pump-overhaul/', 'plant-maintenance/', 'steel-fabrication/', 'equipment-installation/')
DOWNLOADS = {
    'google.pdf':'fuei-google.pdf',
    'fuei-kogyo.jpg':'fuei-kogyo.jpg',
    'qr.png':'fuei-qr.png',
}
NS = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
MISSING = """<!doctype html>
<html lang="ja"><meta charset="utf-8">
<meta name="robots" content="noindex,nofollow">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ページが見つかりません</title>
<body style="font:16px/2 sans-serif;text-align:center;padding:18vh 14px;color:#212b28;background:#fafaf8">
<p>このページは現在公開されていません。</p>"""

def require(test, message):
    if not test:
        raise ValueError(message)

def put(file, text):
    file.parent.mkdir(parents=True, exist_ok=True)
    file.write_text(text,encoding='utf-8')

def check_doc(doc, url):
    for tag in ['<iframe', 'chatgpt.', 'noindex', 'data-design=', '第2案', '第1案', 'デザイン2案', '確認用の', 'streetAddress', 'postalCode']:
        require(tag not in unquote(doc), 'Unexpected text '+tag+' on '+url)
    for tag in ['<h1','<main', '藤栄工業','広島県福山市','name="robots" content="index,follow',
                f'rel="canonical" href="{url}"', f'property="og:url" content="{url}"', 'property="og:image:alt"']:
        require(tag in doc,'Missing '+tag+' on '+url)
    data=json.loads(re.search(r'<script type="application/ld\+json">(.+?)</script>',doc)[1])
    graph = {item['@type']:item for item in data['@graph']}
    require(graph['Organization']['url']==BASE and graph['WebPage']['url']==url,'Invalid schema entity')
    require(graph['Organization']['address']['addressLocality']=='福山市','Incorrect locality')
    if url != BASE:
        require(graph['Service']['url']==url and graph['BreadcrumbList']['itemListElement'][1]['item']==url, 'Invalid service')
    image=re.search(r'property="og:image" content="([^"]+)"',doc)[1]
    require(image.startswith(BASE+'share/') and (SOURCE/image.removeprefix(BASE)).is_file(),'Missing social image')

def share_page(doc):
    # A new URL for messengers which still use the former preview card.
    # Keep the canonical company page and make it usable without JS or a redirect.
    doc=doc.replace(f'property="og:url" content="{BASE}"',f'property="og:url" content="{BASE}line/"')
    def absolute(match):
        path=match[2]
        if path.startswith(('#','tel:', 'https:', 'data:')):
            return match[0]
        return match[1]+'="'+urljoin(BASE,path)+'"'
    doc=re.sub(r'\b(href|src|poster|data-portrait)="([^"]+)"',absolute,doc)
    # Share a readable canonical link on copy. Visible content and form actions are identical.
    return doc.replace('</head>',"""<script>
if (location.pathname === '/reUsu/fuei/line/') {
  history.replaceState(null, '', '/reUsu/fuei/' + location.search + location.hash);
}
</script>
</head>""")

def moved(url, doc):
    # Compatibility for bookmarks shared before the launch, including deep links.
    social='\n'.join(line for line in doc.splitlines() if line.startswith(('<title>','<meta name="description"', '<meta property="og:', '<meta name="twitter:')))
    return f"""<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="{escape(url)}">
{social}
<script>location.replace({json.dumps(url)} + location.search + location.hash)</script>
<meta http-equiv="refresh" content="0; url={escape(url)}">
</head>
<body><a href="{escape(url)}">藤栄工業のページを開く</a></body>
</html>"""

def add_business_cards():
    # Keep this review gallery independent of the company's indexed pages.
    source=HERE/'meishi'
    target=SITE/'meishi'
    target.mkdir()
    html=(source/'index.html').read_text(encoding='utf-8')
    require('content="noindex,nofollow,noimageindex' in html and
            f'property="og:url" content="{BASE}meishi/"' in html, 'Invalid gallery metadata')
    require(html.count('<!-- DESIGNS -->')==1,'Missing gallery slot')
    options=json.loads((source/'designs.json').read_text(encoding='utf-8'))
    require(len(options)==20 and len({item['name'] for item in options})==20,'Missing design')
    # Copy only the specific public materials. No project files or private source data.
    for name in ('gallery.css','gallery.js','preview.jpg','overview.jpg','fuei-cards.pdf'):
        shutil.copyfile(source/name,target/name)
    for folder in ('small','large'):
        (target/folder).mkdir()
    entries=[]
    for number,item in enumerate(options,1):
        code=f'{number:02}'
        orient='h' if number<=16 else 'v'
        width,height=(728,440) if orient=='h' else (440,728)
        name=escape(item['name'])
        note=escape(item['text'])
        sides=[]
        for face,caption in [('front','表面'),('back','裏面')]:
            filename=f'{code}-{face}.jpg'
            for folder in ('small','large'):
                asset=source/folder/filename
                require(not asset.is_symlink() and asset.stat().st_size>1024, 'Invalid card '+filename)
                shutil.copyfile(asset,target/folder/filename)
            load='eager' if number<=3 else 'lazy'
            sides.append(f'''<a class="face {face}" href="large/{filename}" data-side="{face}" aria-label="{code} {name}の表裏を拡大（{caption}から）">
              <img loading="{load}" decoding="async" width="{width}" height="{height}" src="small/{filename}" alt="{code} {name} {caption}">
              <span class="side-label">{caption}</span>
            </a>''')
        entries.append(f'''<article class="design {orient}" data-code="{code}" data-note="{note}" aria-labelledby="name-{code}">
          <div class="faces">{"".join(sides)}</div>
          <h2 id="name-{code}"><span class="no">{code}</span><span class="title">{name}</span></h2>
          <button type="button" class="choose dynamic" aria-pressed="false" aria-label="{code} {name}を選ぶ"><svg aria-hidden="true"><use href="#i-plus"/></svg><span>選ぶ</span></button>
        </article>''')
    put(target/'index.html',html.replace('<!-- DESIGNS -->',chr(10).join(entries)))
    with ZipFile(target/'fuei-meishi.zip','w') as z:
        for name in ('overview.jpg','fuei-cards.pdf'):
            z.write(target/name,name)
        for asset in sorted((target/'large').glob('*.jpg')):
            z.write(asset,'cards/'+asset.name)

def add_print_proof():
    # Public shell and encrypted package only. The URL fragment is kept out of the repository.
    source = HERE/'card-print'
    dest = SITE/'meishi/11'
    names = {'index.html', 'print.css', 'print.js', 'cover.jpg', 'card.bin'}
    require({p.name for p in source.iterdir()} == names, 'Unexpected proof asset')
    html = (source/'index.html').read_text(encoding='utf-8')
    require('content="noindex,nofollow,noimageindex' in html and
            f'property="og:url" content="{BASE}meishi/11/"' in html, 'Invalid proof metadata')
    blob = (source/'card.bin').read_bytes()
    require(len(blob) > 28 and not blob.startswith((b'%PDF', b'{', b'\xff\xd8')), 'Expected an encrypted package')
    dest.mkdir()
    for name in names:
        asset = source/name
        require(asset.is_file() and not asset.is_symlink(), 'Invalid proof asset')
        shutil.copyfile(asset, dest/name)
    # The direct reader embeds the encrypted original and two vector page previews.
    # It never needs to fetch the card separately or launch a browser PDF plug-in.
    reader = HERE/'card-reader/index.html'
    require(reader.is_file() and not reader.is_symlink(), 'Missing inline print reader')
    doc = reader.read_text(encoding='utf-8')
    require('noindex,nofollow' in doc and 'application/octet-stream' in doc and
            f'{BASE}meishi/11/pdf/' in doc, 'Invalid print reader')
    put(dest/'pdf/index.html', doc)

def add_notebook():
    # App shell only. Never copy the development or test directory into Pages.
    src = HERE / 'notebook'
    dest = SITE / 'app'
    allow = {
        'index.html', 'app.webmanifest', 'mark.svg', 'mark-192.png', 'mark-512.png', 'sw.js',
        'diagram.png', 'report.ttf', 'inter.woff2', 'licenses.txt', 'Noto-license.txt', 'Inter-license.txt'
    }
    allow.update('vision/'+n for n in ('reader-v1.js','tinyclip-fuei-v1.onnx','ort-v1.24.3.wasm','notice.txt'))
    allow.update(('ocr/worker.min.js','ocr/tesseract-core-lstm.wasm.js','ocr/jpn.traineddata'))
    allow.update('sample/'+n+'.webp' for n in ('pump','rig','measure','hands','pool','rail','hoist','atelier','frame'))
    doc = (src/'index.html').read_text(encoding='utf-8')
    require('noindex,nofollow,noimageindex' in doc and '藤栄工業｜現場手帳' in doc, 'Invalid app metadata')
    require("form-action 'none'" in doc and 'unsafe-eval' not in doc, 'App content policy missing')
    manifest = json.loads((src/'app.webmanifest').read_text(encoding='utf-8'))
    require(manifest['scope'] == './' and manifest['start_url'].startswith('./?'), 'Invalid app scope')
    for ext in ['js', 'css']:
        hits = [f.name for f in src.glob('work-*.'+ext) if re.fullmatch('work-[0-9a-f]{12}[.]'+ext,f.name)]
        require(len(hits)==1 and './'+hits[0] in doc, 'Expected one hashed asset for '+ext)
        allow.add(hits[0])
    require(not src.is_symlink() and not any(f.is_symlink() for f in src.rglob('*')), 'No symlinks in the app')
    require({str(f.relative_to(src)) for f in src.rglob('*') if f.is_file()} == allow, 'Unexpected app files')
    for name in sorted(allow):
        path = dest/name
        path.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(src/name,path)
    put(dest/'index.html', doc.replace('</head>',f''' <meta property="og:url" content="{BASE}app/">
 <meta property="og:image" content="{BASE}techo/cover.jpg">
 <meta property="og:image:secure_url" content="{BASE}techo/cover.jpg">
 <meta property="og:image:type" content="image/jpeg">
 <meta property="og:image:width" content="1200">
 <meta property="og:image:height" content="630">
 <meta property="og:image:alt" content="藤栄工業　現場手帳">
</head>'''))

def add_guide():
    # Only the reviewed guide, demonstration video and marked examples are public.
    src = HERE / 'techo'
    dest = SITE / 'techo'
    allow = {
        'index.html', 'guide.css', 'guide.js', 'guide.mp4', 'team.mp4', 'cost.mp4', 'cover.jpg', 'screen.png',
        'sample-quote.jpg', 'sample-report.jpg', 'sample-invoice.jpg',
        'line.html', 'line.css', 'line.js', 'line-card.jpg',
        'day.html', 'day.css', 'day.js', 'day.mp4', 'day.vtt', 'day-card.jpg', 'day-poster.jpg',
        'photo.html', 'photo.css', 'photo-card.jpg', 'photo.mp4', 'sample-photos.jpg', 'sample-photos.pdf',
        'reply.html', 'reply.js', 'reply.css', 'sample.html', 'sample-order.jpg', 'sample-order.pdf'
    }
    allow.update(f'steps/{i:02}.webp' for i in range(1, 21))
    require(not src.is_symlink() and not any(f.is_symlink() for f in src.rglob('*')),
            'Unexpected link in the notebook guide')
    require({str(f.relative_to(src)) for f in src.rglob('*') if f.is_file()} == allow,
            'Unexpected files in the notebook guide')
    doc = (src/'index.html').read_text(encoding='utf-8')
    require('noindex,nofollow,noimageindex' in doc and f'property="og:url" content="{BASE}techo/help.html"' in doc,
            'Invalid notebook guide metadata')
    require('href="./"' in doc and f'{BASE}techo/cover.jpg' in doc and "connect-src 'none'" in doc,
            'Missing app link, artwork or guide content policy')
    day = (src/'day.html').read_text(encoding='utf-8')
    require('href="./day.html"' in doc and 'noindex,nofollow,noimageindex' in day
            and f'property="og:url" content="{BASE}techo/day.html"' in day
            and f'{BASE}techo/day-card.jpg' in day and 'href="./"' in day
            and "connect-src 'none'" in day and 'src="./day.mp4"' in day
            and 'src="./day.vtt"' in day and '<form' not in day, 'Invalid workday video page')
    with (src/'day.mp4').open('rb') as clip:
        require(clip.read(8)[4:] == b'ftyp', 'Invalid workday video')
    (dest/'steps').mkdir(parents=True, exist_ok=False)
    for name in sorted(allow):
        shutil.copyfile(src/name, dest/('help.html' if name=='index.html' else name))
    # Both old bookmarks open the notebook directly. The video is only loaded from Help.
    app=SITE/'app'
    landing=(app/'index.html').read_text(encoding='utf-8')
    landing=landing.replace(f'content="{BASE}app/"',f'content="{BASE}techo/"')
    landing=landing.replace('src="./','src="../app/').replace('href="./','href="../app/')
    landing=landing.replace('href="../app/app.webmanifest"','href="./app.webmanifest"')
    require('src="../app/work-' in landing and 'work-' in landing and '<video' not in landing,'Invalid app entry point')
    put(dest/'index.html',landing)
    # This extra entry is uncached by the previous service worker. Its first
    # navigation reaches the new photo UI even on an already installed phone.
    put(dest/'photo-start.html',landing)
    put(dest/'line-start.html',landing)
    manifest=json.loads((app/'app.webmanifest').read_text(encoding='utf-8'))
    for icon in manifest['icons']:
        icon['src']='../app/'+icon['src'].removeprefix('./')
    put(dest/'app.webmanifest',json.dumps(manifest,ensure_ascii=False,indent=2))
    (dest/'ocr').mkdir()
    (dest/'vision').mkdir()
    for file in ('sw.js','ocr/worker.min.js','vision/reader-v1.js'):
        shutil.copyfile(app/file,dest/file)
    sample=(dest/'sample.html').read_text(encoding='utf-8')
    require('noindex,nofollow' in sample and 'reply.html#trial' in sample and (dest/'sample-order.pdf').read_bytes().startswith(b'%PDF-'), 'Invalid sample order')
    intro=(dest/'line.html').read_text(encoding='utf-8')
    require('noindex,nofollow,noimageindex' in intro and 'href="./line-start.html#line-trial"' in intro and 'href="./line-start.html#photo"' in intro and f'{BASE}techo/line-card.jpg' in intro and "connect-src 'none'" in intro and '<form' not in intro, 'Invalid group guide')
    guide=(dest/'photo.html').read_text(encoding='utf-8')
    require('noindex,nofollow,noimageindex' in guide and 'href="./photo-start.html#photo-trial"' in guide and 'href="./photo-start.html#photo"' in guide and f'{BASE}techo/photo-card.jpg' in guide and "connect-src 'none'" in guide,'Invalid photo trial page')
    require((dest/'sample-photos.pdf').read_bytes().startswith(b'%PDF-'),'Invalid photo example')
    reply=(dest/'reply.html').read_text(encoding='utf-8')
    require("connect-src 'none'" in reply and 'noindex,nofollow' in reply and 'reply.js' in reply, 'Invalid response page')

def prepare(mode):
    require(mode in {'publish','remove'}, 'Unknown publication mode')
    OUT.mkdir(exist_ok=False)
    if mode == 'remove':
        put(OUT/'404.html', MISSING+'</body></html>')
        put(OUT/'robots.txt','User-agent: *\nDisallow: /\n')
        return
    for asset in SOURCE.rglob('*'):
        require(not asset.is_symlink() and not asset.name.startswith('.'),'Unexpected hidden file or symlink')
        if asset.is_file():
            require(asset.suffix in {'.html','.txt','.pdf','.mp4','.svg','.js','.css','.woff','.webp','.jpg','.png','.xml'},'Unexpected file')
    require(len(list(SOURCE.rglob('*.html'))) == len(SLUGS),'Unexpected HTML files')
    pages={slug:(SOURCE/slug/'index.html').read_text(encoding='utf-8') for slug in SLUGS}
    for slug,doc in pages.items():
        check_doc(doc, BASE+slug)
    sitemap=ET.parse(SOURCE/'sitemap.xml')
    require([u.text for u in sitemap.iter(NS+'loc')]==[BASE+p for p in SLUGS],'XML sitemap mismatch')
    robots=(SOURCE/'robots.txt').read_text(encoding='utf-8')
    require('Disallow:' not in robots and 'Sitemap: '+BASE+'sitemap.xml' in robots,'Incorrect robots rules')
    materials=(HERE/'materials.html').read_text(encoding='utf-8')
    require('name="robots" content="noindex,nofollow' in materials and
            f'property="og:url" content="{BASE}share/"' in materials, 'Incorrect materials metadata')
    for name, saved in {**DOWNLOADS,'qr.pdf':'fuei-qr-print.pdf'}.items():
        require((SOURCE/'share'/name).is_file() and f'href="{name}" download="{saved}"' in materials, 'Missing download '+name)
    require('href="fuei.zip" download="fuei.zip"' in materials, 'Missing download bundle')
    shutil.copytree(SOURCE,SITE)
    # Include only the three files named on the page, never the entire share directory.
    with ZipFile(SITE/'share/fuei.zip','w') as bundle:
        for name, saved in DOWNLOADS.items():
            bundle.write(SITE/'share'/name, saved)
    put(SITE/'share/index.html',materials)
    add_business_cards()
    add_print_proof()
    add_notebook()
    add_guide()
    put(OUT/'404.html',MISSING+f'<a style="color:#923428" href="{BASE}">藤栄工業のホームページへ</a></body></html>')
    put(OUT/'robots.txt',robots)
    put(SITE/'line/index.html',share_page(pages['']))
    for slug,doc in pages.items():
        put(SITE/'2'/slug/'index.html',moved(BASE+slug,doc))
    put(SITE/'2/fax/index.html',moved(BASE+'fax.pdf','<title>藤栄工業｜FAX相談用紙</title>'))
    print('Ready: 5 public pages, XML sitemap, LINE sharing URL, 6 legacy addresses, 20 two-sided cards, local notebook and guide. No external frame.')

if __name__=='__main__':
    prepare(sys.argv[1])
