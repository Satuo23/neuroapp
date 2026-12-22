#!/usr/bin/env python3
"""Read-only public verification against exact Git objects; Python 3.11+."""
import argparse
import hashlib
import http.client
import json
import re
import subprocess
import sys
import time
import uuid
from pathlib import Path
from urllib.parse import urlsplit

ORIGIN = 'https://cereora.com'
STATUS = '/cereora-runtime/status'
SHA = re.compile(r'[0-9a-f]{40}\Z')
ROOTS = {'index.html', 'manifest.webmanifest', 'sw.js', 'offline-files.js'}
CORE = ROOTS | {'assets/start.js', 'assets/modules/app.js'}
ANCHORS = {'assets/hangar/three.js', 'assets/hangar/ship.js', 'assets/modules/universe.js'}
TYPES = {'.html','.css','.js','.webp','.png','.svg','.ttf','.woff2','.mp3','.webmanifest','.txt'}


def git(repo, *args):
    return subprocess.check_output(['git','-C',str(repo),*args], stderr=subprocess.PIPE)


def resolve(repo, sha):
    if not SHA.fullmatch(sha):
        raise ValueError('Use an exact lowercase 40-character commit SHA')
    if git(repo,'rev-parse','--verify',sha+'^{commit}').decode().strip() != sha:
        raise ValueError('Selected object is not that exact commit')
    return sha


def public(name):
    if name in {'robots.txt', 'sitemap.xml', 'games/guide.css'} or re.fullmatch(
            r'games/([a-z0-9]+(-[a-z0-9]+)*/)?index\.html', name):
        return True
    return (name in ROOTS or (re.fullmatch(r'(assets|credits)/[a-zA-Z0-9_./-]+',name)
            and '..' not in name and Path(name).suffix in TYPES))


def tree(repo, sha):
    out = {}
    for record in git(repo,'ls-tree','-r','-z',sha).split(b'\0'):
        if not record:
            continue
        meta, raw = record.split(b'\t',1)
        name = raw.decode('utf-8', errors='surrogateescape')
        if not public(name):
            continue
        mode, kind, oid = meta.decode().split()
        if mode not in ('100644','100755') or kind != 'blob':
            raise ValueError(f'Non-regular public file: {name}')
        out[name] = oid
    return out


def served_path(name):
    if name.startswith('games/') and name.endswith('/index.html'):
        return '/' + name.removesuffix('index.html')
    return '/' if name == 'index.html' else '/' + name


def served_bytes(name, blob):
    # server.mjs appDocument: absolute social preview URL, same home entry.
    # Match JavaScript String.replace (first occurrence only) and UTF-8 decoding.
    if name == 'index.html':
        return blob.decode('utf-8',errors='replace').replace(
            './assets/arcade/cereora-share.png', ORIGIN+'/assets/arcade/cereora-share.png',1).encode()
    return blob


def manifest(repo, sha, base=None, scope='release'):
    sha = resolve(repo, sha)
    current = tree(repo, sha)
    if not CORE <= current.keys():
        raise ValueError('Missing required Cereora public files: '+str(sorted(CORE-current.keys())))
    if base is None:
        parents = git(repo,'rev-list','--parents','-n','1',sha).decode().split()
        base = parents[1] if len(parents)>1 else None
    if base:
        resolve(repo,base)
        git(repo,'merge-base','--is-ancestor',base,sha)
    old = tree(repo,base) if base else {}
    changed = {p for p in current.keys() | old.keys() if current.get(p)!=old.get(p)}
    selected = (set(current) | changed if scope=='full' or not base else
                CORE | (ANCHORS & current.keys()) | {p for p in current if p.startswith('assets/planet/')} | changed)
    checks = []
    for name in sorted(selected):
        item = {'path':served_path(name)}
        if name not in current:
            item['status'] = 404
        else:
            data = served_bytes(name,git(repo,'cat-file','blob',current[name]))
            item.update(status=200,size=len(data),sha256=hashlib.sha256(data).hexdigest())
        checks.append(item)
    return {'commit':sha,'base':base,'scope':scope,'checks':checks}


class CheckError(Exception):
    pass


def request(path, *, bust, limit, deadline, origin=ORIGIN, timeout=12):
    # Production CLI has a fixed HTTPS origin. Local tests inject loopback HTTP.
    u = urlsplit(origin)
    remaining = deadline-time.monotonic()
    if remaining <= 0:
        raise CheckError('Verification deadline reached')
    conn = (http.client.HTTPSConnection if u.scheme=='https' else http.client.HTTPConnection)(
        u.hostname,u.port,timeout=min(timeout,remaining))
    headers = {'User-Agent':'Cereora-Release-Check/2.0','Accept-Encoding':'identity'}
    if bust:
        path += ('&' if '?' in path else '?')+'__cereora_verify='+uuid.uuid4().hex
        headers.update({'Cache-Control':'no-cache, no-store, max-age=0','Pragma':'no-cache'})
    try:
        conn.request('GET',path,headers=headers)
        response = conn.getresponse()
        meta = {k.lower():v for k,v in response.getheaders()}
        if meta.get('content-encoding','identity').lower() != 'identity':
            raise CheckError('Unexpected content encoding')
        # No redirects, conditional requests, cookies or Range requests.
        if response.status != 200:
            return response.status,meta,None,0,None
        declared = meta.get('content-length')
        if declared is not None and (not declared.isdecimal() or int(declared)>limit):
            raise CheckError('Unexpected response length')
        digest = hashlib.sha256(); size = 0; chunks = [] if path.split('?')[0]==STATUS else None
        while True:
            remaining = deadline-time.monotonic()
            if remaining <= 0:
                raise CheckError('Verification deadline reached')
            # read1 avoids waiting for the whole buffer before checking deadline.
            if conn.sock is not None:
                conn.sock.settimeout(min(timeout,remaining))
            chunk = response.read1(min(65536,limit-size+1))
            if not chunk:
                break
            size += len(chunk)
            if size > limit:
                raise CheckError('Response exceeds expected size')
            digest.update(chunk)
            if chunks is not None:
                chunks.append(chunk)
        if declared is not None and size != int(declared):
            raise CheckError('Truncated response')
        return response.status,meta,digest.hexdigest(),size,b''.join(chunks) if chunks is not None else None
    except (OSError,http.client.HTTPException) as e:
        raise CheckError(type(e).__name__) from e
    finally:
        conn.close()


def verify_round(m, deadline, origin=ORIGIN):
    expected = m['commit'][:12]
    def status(bust):
        code, headers, _, _, body = request(STATUS,bust=bust,limit=65536,deadline=deadline,origin=origin)
        if code != 200:
            raise CheckError(f'{STATUS}: HTTP {code}')
        try:
            value=json.loads(body)
        except (ValueError,UnicodeError,TypeError):
            raise CheckError('Invalid status JSON') from None
        if not isinstance(value,dict) or value.get('app')!='Cereora' or value.get('mode')!='live':
            raise CheckError('Unexpected application identity or mode')
        if value.get('release')!=expected:
            actual=value.get('release')
            safe=actual if isinstance(actual,str) and re.fullmatch('[a-f0-9]{12}',actual) else 'unknown'
            raise CheckError(f'Public revision {safe}; expected {expected}')
        if 'no-store' not in headers.get('cache-control','').lower():
            raise CheckError('Status lacks no-store')
    # Stop early during pending restart. Check both routes again after assets.
    for bust in (True,False):
        status(bust)
    for bust in (False,True):
        for item in m['checks']:
            path=item['path']; label='cache-busted' if bust else 'ordinary'
            try:
                code,headers,digest,size,_=request(path,bust=bust,limit=item.get('size',0),deadline=deadline,origin=origin)
                if code!=item['status']:
                    raise CheckError(f'HTTP {code}, expected {item["status"]}')
                if headers.get('x-cereora-release')!=expected:
                    raise CheckError('Missing or different X-Cereora-Release header')
                if code==200 and (digest!=item['sha256'] or size!=item['size']):
                    raise CheckError('Content checksum/length mismatch')
            except CheckError as e:
                raise CheckError(f'{path} ({label}): {e}') from e
    for bust in (False,True):
        status(bust)


def verify(m, *, wait=1200, interval=30, stable=2, origin=ORIGIN, clock=time.monotonic, sleep=time.sleep, check=verify_round, log=print):
    deadline=clock()+wait; attempts=0; streak=0; last_error=None
    while clock()<deadline:
        attempts+=1
        try:
            check(m,deadline,origin)
            if clock()>=deadline:
                raise CheckError('Verification deadline reached')
            streak+=1
            log(f'Round {attempts}: all {len(m["checks"])} paths matched both URL variants ({streak}/{stable})')
            if streak>=stable:
                return {'state':'PUBLIC_VERIFIED','attempts':attempts,'stable_rounds':streak,'last_error':None}
        except CheckError as e:
            last_error=str(e); streak=0
            log(f'Round {attempts}: not verified — {last_error}')
        if clock()<deadline:
            sleep(min(interval,deadline-clock()))
    return {'state':'PUBLIC_NOT_VERIFIED','attempts':attempts,'stable_rounds':streak,'last_error':last_error or 'Deadline before stable rounds completed'}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--repo',default='.')
    p.add_argument('--commit',required=True)
    p.add_argument('--base',help='Exact previous verified SHA; default first parent')
    p.add_argument('--scope',choices=['release','full'],default='release')
    p.add_argument('--wait',type=int,default=1200)
    p.add_argument('--interval',type=int,default=30)
    p.add_argument('--stable',type=int,default=2)
    p.add_argument('--report-dir',type=Path,default=Path('verification-report'))
    p.add_argument('--manifest-only',action='store_true')
    a=p.parse_args()
    if not (1<=a.wait<=3600 and 1<=a.interval<=300 and 1<=a.stable<=5):
        p.error('Invalid wait, interval or stable rounds')
    a.report_dir.mkdir(parents=True,exist_ok=True)
    result={'commit':a.commit,'state':'VERIFIER_ERROR'}
    try:
        m=manifest(a.repo,a.commit,a.base,a.scope)
        (a.report_dir/'manifest.json').write_text(json.dumps(m,indent=2)+'\n')
        result.update(base=m['base'],scope=m['scope'],paths=len(m['checks']))
        if a.manifest_only:
            result['state']='EXPECTATIONS_GENERATED'
        else:
            result.update(verify(m,wait=a.wait,interval=a.interval,stable=a.stable))
    except (ValueError,OSError,subprocess.SubprocessError) as e:
        result['last_error']=str(e)
    (a.report_dir/'result.json').write_text(json.dumps(result,indent=2)+'\n')
    print(json.dumps(result,indent=2))
    return 0 if result['state'] in ('PUBLIC_VERIFIED','EXPECTATIONS_GENERATED') else 1

if __name__=='__main__':
    sys.exit(main())
