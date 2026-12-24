"""Prepare an isolated static review. Nothing is fetched on a visitor's request."""
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path
from urllib.parse import urljoin
from urllib.request import build_opener, HTTPRedirectHandler, Request
import json
import re
import sys
import time

HERE = Path(__file__).resolve().parent
OUT = Path('public')
BASE = 'https://fujisan09.github.io/reUsu/fuei/'
ORIGINS = {
    '1': 'https://hiroshima-plant-works.fujisan09.chatgpt.site/',
    '2': 'https://fuei-atelier.fujisan09.chatgpt.site/'
}
class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None

def read(origin, name, digest):
    tail = name[:-len("index.html")] if name.endswith("index.html") else name
    url = origin + tail
    for trial in range(3):
        try:
            req = Request(url, headers={'User-Agent': 'Fuei-StaticReview/1.0', 'Accept-Encoding': 'identity'})
            with build_opener(Direct()).open(req, timeout=28) as r:
                if r.status != 200:
                    raise RuntimeError("Page did not load")
                data = r.read(6_000_000)
            if sha256(data).hexdigest() != digest:
                raise ValueError("Source changed: " + name)
            return data
        except (OSError, ValueError):
            if trial == 2:
                raise
            time.sleep(1 + trial)

def asset(item):
    key, name, digest = item
    if not re.fullmatch(r'[a-zA-Z0-9._/-]+',name) or '..' in name or name.startswith('/'):
        raise ValueError("Unexpected asset path")
    origin = ORIGINS[key]
    dest = OUT / 'fuei' / key / name
    buf = read(origin, name, digest)
    if name.endswith('.html'):
        new = BASE + key + '/'
        html = buf.decode('utf-8').replace(origin,new)
        if any(s in html.lower() for s in ['chatgpt', 'auth.openai']) or 'name="robots" content="noindex,nofollow"' not in html:
            raise ValueError('Check canonical addresses and indexing')
        if name == 'index.html':
            label = '鉄を組む。機械を守る。' if key == '1' else '手をかけて、また動かす。'
            title = '藤栄工業｜第' + key + '案　' + label
            html = re.sub(r'<meta property="og:title" content="[^"]*">','<meta property="og:title" content="'+title+'">',html)
            html = re.sub(r'<meta name="twitter:title" content="[^"]*">','<meta name="twitter:title" content="'+title+'">',html)
        buf = html.encode('utf-8')
    if b'chatgpt' in buf.lower():
        raise ValueError("An original hostname was left in a file")
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_bytes(buf)
    return name

def prepare(mode):
    if mode not in {'preview','remove'}:
        raise ValueError("Unknown publication type")
    OUT.mkdir(exist_ok=False)
    (OUT/'robots.txt').write_text("User-agent: *\nDisallow: /\n",encoding='utf-8')
    (OUT/'404.html').write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ページが見つかりません</title><body style="font:16px/2 sans-serif;text-align:center;padding:18vh 14px">このページは現在公開されていません。</body></html>',encoding='utf-8')
    if mode == 'remove':
        return
    files = json.loads((HERE/'files.json').read_text(encoding='utf-8'))
    with ThreadPoolExecutor(max_workers=4) as pool:
        written = list(pool.map(asset, files))
    if len(written)!=79 or written.count('index.html')!=2:
        raise RuntimeError('Incomplete preview')
    (OUT/'fuei'/'index.html').write_bytes((HERE/'choose.html').read_bytes())
    print("Ready. Two designs and eight service pages.")

if __name__ == '__main__':
    prepare(sys.argv[1])
