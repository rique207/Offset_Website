"""Download public Roblox headshots and embed them in index.html. No dependencies."""
import base64, json, re, time, urllib.request, urllib.parse
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NAMES = ['lovevyrn', 'rikdevv', 'ZitDex']

def get(url, payload=None):
    headers = {'User-Agent': 'OffsetStudio/1.0', 'Accept': 'application/json'}
    data = None
    if payload is not None:
        data = json.dumps(payload).encode()
        headers['Content-Type'] = 'application/json'
    with urllib.request.urlopen(urllib.request.Request(url, data=data, headers=headers), timeout=20) as r:
        return json.load(r)

def main():
    path = ROOT / 'index.html'
    html = path.read_text(encoding='utf-8')
    pattern = r'const SAVED_AVATARS = (\{[^\n]*\}); // AVATAR_CACHE'
    match = re.search(pattern, html)
    if not match:
        raise RuntimeError('Avatar cache not found. Use the V5 index.html.')
    cache = json.loads(match.group(1))
    users = get('https://users.roblox.com/v1/usernames/users', {'usernames': NAMES, 'excludeBannedUsers': False})
    ids = {int(u['id']):u.get('requestedUsername',u['name']).lower() for u in users['data'] if u.get('requestedUsername',u['name']).lower() in [n.lower() for n in NAMES]}
    pending = dict(ids)
    for attempt in range(5):
        if not pending: break
        query = urllib.parse.urlencode({'userIds':','.join(map(str,pending)), 'size':'420x420','format':'Png','isCircular':'false'})
        thumbs = get('https://thumbnails.roblox.com/v1/users/avatar-headshot?'+query)
        for t in thumbs.get('data',[]):
            uid = t.get('targetId'); url = t.get('imageUrl')
            if uid not in pending or t.get('state') != 'Completed' or not url: continue
            host = urllib.parse.urlsplit(url)
            if host.scheme != 'https' or not (host.hostname or '').endswith('.rbxcdn.com'): continue
            try:
                with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'OffsetStudio/1.0'}),timeout=20) as r:
                    raw = r.read(5_000_001)
                if not raw.startswith(b'\x89PNG\r\n\x1a\n') or len(raw)>5_000_000: raise ValueError('Invalid PNG')
                cache[pending[uid]] = 'data:image/png;base64,'+base64.b64encode(raw).decode('ascii')
                print('OK:', pending.pop(uid))
            except Exception as e: print('Image download failed:', e)
        if pending and attempt < 4: time.sleep(2)
    result = re.sub(pattern, lambda _: 'const SAVED_AVATARS = '+json.dumps(cache,separators=(',',':'))+'; // AVATAR_CACHE', html, count=1)
    path.write_text(result,encoding='utf-8')
    missing = [n for n in NAMES if n.lower() not in cache]
    if missing: print('Still unavailable:', ', '.join(missing))
    else: print('All three avatars saved in index.html. Open it in your browser.')
    return 1 if missing else 0

if __name__ == '__main__':
    try: raise SystemExit(main())
    except Exception as e: print('ERROR:',e); raise SystemExit(1)
