import hashlib
import importlib.util
import json
import subprocess
import tempfile
import threading
import time
import unittest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

spec=importlib.util.spec_from_file_location('verifier',Path(__file__).resolve().parents[1]/'scripts/verify-cereora.py')
v=importlib.util.module_from_spec(spec); spec.loader.exec_module(v)

class GitTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory(); self.addCleanup(self.temp.cleanup)
        self.repo=Path(self.temp.name)
        self.git('init','-q'); self.git('config','user.name','Fixture'); self.git('config','user.email','fixture@example.invalid')
        for name in v.CORE|{'assets/planet/model.js','assets/hangar/three.js','assets/other/remove.js','assets/other/unchanged.js','private.db'}:
            p=self.repo/name; p.parent.mkdir(parents=True,exist_ok=True); p.write_bytes(b'first')
        (self.repo/'index.html').write_text('./assets/arcade/cereora-share.png ./assets/arcade/cereora-share.png')
        self.base=self.commit()
        (self.repo/'assets/planet/model.js').write_bytes(b'new')
        (self.repo/'assets/other/remove.js').unlink()
        (self.repo/'assets/new.webp').write_bytes(b'\x00\xff'*900001)
        self.sha=self.commit()
        (self.repo/'assets/planet/model.js').write_bytes(b'UNCOMMITTED')
    def git(self,*args):
        return subprocess.check_output(['git','-C',str(self.repo),*args]).decode().strip()
    def commit(self):
        self.git('add','-A'); self.git('commit','-qm','fixture'); return self.git('rev-parse','HEAD')
    def checks(self,**kwargs):
        m=v.manifest(self.repo,self.sha,**kwargs); return m,{i['path']:i for i in m['checks']}
    def test_exact_git_bytes_not_working_tree(self):
        m,c=self.checks(); self.assertEqual(m['base'],self.base)
        self.assertEqual(c['/assets/planet/model.js']['sha256'],hashlib.sha256(b'new').hexdigest())
        self.assertEqual(c['/assets/new.webp']['size'],1800002)
    def test_scope_and_deletion(self):
        _,c=self.checks(); self.assertEqual(c['/assets/other/remove.js']['status'],404)
        self.assertNotIn('/assets/other/unchanged.js',c); self.assertNotIn('/private.db',c)
        self.assertIn('/assets/hangar/three.js',c)
        _,full=self.checks(scope='full'); self.assertIn('/assets/other/unchanged.js',full)
    def test_transformed_homepage(self):
        _,c=self.checks(); body=b'https://cereora.com/assets/arcade/cereora-share.png ./assets/arcade/cereora-share.png'
        self.assertEqual(c['/']['sha256'],hashlib.sha256(body).hexdigest())
    def test_reject_short_sha(self):
        with self.assertRaises(ValueError): v.manifest(self.repo,self.sha[:12])
    def test_explicit_base(self):
        m,_=self.checks(base=self.base); self.assertEqual(m['base'],self.base)
    def test_nonancestor_base_rejected(self):
        with self.assertRaises(subprocess.CalledProcessError): v.manifest(self.repo,self.base,self.sha)
    def test_discovery_routes(self):
        for name in ['robots.txt','sitemap.xml','games/guide.css','games/index.html','games/draw-or-die/index.html']:
            self.assertTrue(v.public(name))
            self.assertEqual(v.served_path(name),'/'+name.removesuffix('index.html'))
        for name in ['other.xml','games/hidden.html','games/a/b/index.html','games/../index.html','assets/site.xml']:
            self.assertFalse(v.public(name))

    def test_public_path_filter(self):
        for name in ['assets/../private.db','scripts/cpanel-app.cjs','assets/a b.js','assets/private.db','assets/foo..js']:
            self.assertFalse(v.public(name))

class HTTPTests(unittest.TestCase):
    def setUp(self):
        self.sha='a'*40; self.data=b'\x00\xff'*900001
        self.m={'commit':self.sha,'checks':[{'path':'/assets/test.webp','status':200,'size':len(self.data),'sha256':hashlib.sha256(self.data).hexdigest()},{'path':'/assets/deleted.js','status':404}]}
        self.mode='good'; self.requests=[]; outer=self
        class Handler(BaseHTTPRequestHandler):
            def log_message(self,*a): pass
            def do_GET(self):
                url=urlsplit(self.path); bust=bool(url.query); outer.requests.append((url.path,bust,self.headers.get('Cache-Control')))
                mode=outer.mode; rev=outer.sha[:12]; code=200; header=rev
                if url.path==v.STATUS:
                    if mode=='restart': code=503; body=b'wait'
                    elif mode=='invalid': body=b'not json'
                    else:
                        if mode=='old' or (mode=='switch' and len(outer.requests)>6): rev='b'*12
                        body=json.dumps({'app':'Cereora','mode':'live','release':rev}).encode()
                elif url.path=='/assets/deleted.js':
                    code=200 if mode=='not_deleted' else 404; body=b''
                else:
                    body=outer.data
                    if mode=='stale' and not bust: body=b'x'+body[1:]
                    if mode=='bust_stale' and bust: body=b'x'+body[1:]
                    if mode=='oversize': body+=b'X'
                    if mode=='truncated': body=body[:-1]
                    if mode=='wrong_header': header='b'*12
                    if mode=='redirect': code=302
                    if mode=='fallback': body=b'<html>Not found</html>'
                self.send_response(code); self.send_header('Content-Length',str(len(body)+(1 if mode=='truncated' and url.path=='/assets/test.webp' else 0)))
                self.send_header('Cache-Control','no-store' if url.path==v.STATUS else 'no-cache')
                self.send_header('X-Cereora-Release',header)
                if mode=='redirect': self.send_header('Location','https://example.invalid/')
                self.end_headers()
                try: self.wfile.write(body)
                except (BrokenPipeError,ConnectionResetError): pass
        self.server=ThreadingHTTPServer(('127.0.0.1',0),Handler)
        thread=threading.Thread(target=self.server.serve_forever,daemon=True); thread.start()
        self.addCleanup(self.server.server_close); self.addCleanup(self.server.shutdown)
        self.origin=f'http://127.0.0.1:{self.server.server_port}'
    def check(self): v.verify_round(self.m,time.monotonic()+8,self.origin)
    def test_success_large_binary_and_cache_modes(self):
        self.check(); self.assertIn(('/assets/test.webp',False,None),self.requests)
        self.assertTrue(any(path=='/assets/test.webp' and bust and 'no-cache' in h for path,bust,h in self.requests))
    def test_bad_cases(self):
        for mode in ('restart','old','invalid','stale','bust_stale','oversize','truncated','wrong_header','redirect','fallback','not_deleted','switch'):
            with self.subTest(mode=mode):
                self.mode=mode; self.requests.clear()
                with self.assertRaises(v.CheckError): self.check()
    def test_pending_restart_does_not_fetch_assets(self):
        self.mode='old'
        with self.assertRaises(v.CheckError): self.check()
        self.assertTrue(all(path==v.STATUS for path,_,_ in self.requests))

class RetryTests(unittest.TestCase):
    def simulate(self,states,wait=10):
        now=[0]; states=iter(states)
        def check(*a):
            if not next(states,False): raise v.CheckError('pending')
        return v.verify({'checks':[]},wait=wait,interval=1,stable=2,clock=lambda:now[0],sleep=lambda s:now.__setitem__(0,now[0]+s),check=check,log=lambda _:None)
    def test_delayed_restart_then_success(self):
        r=self.simulate([False,False,True,True]); self.assertEqual(r['state'],'PUBLIC_VERIFIED'); self.assertEqual(r['attempts'],4)
    def test_intermittent_release_resets_streak(self):
        r=self.simulate([True,False,True,True]); self.assertEqual(r['attempts'],4)
    def test_deadline_never_success(self):
        r=self.simulate([True,False,True],wait=3); self.assertEqual(r['state'],'PUBLIC_NOT_VERIFIED')

if __name__=='__main__': unittest.main()
