"""Loopback-only development room. Run via start.py."""
import asyncio
import os
import re
import threading
import sys
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SITE = Path(__file__).resolve().parents[1] / 'output/site'
os.environ.update(CAMPUS_PRIVATE='1', CAMPUS_FOOTBALL='1', CAMPUS_PORT='18785',
                  CAMPUS_ORIGINS='http://127.0.0.1:18784 http://localhost:18784')
import server


class Local(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=str(SITE), **kw)

    def send_head(self):
        path = self.path.split('?')[0]
        if path in ('/', '/campus/'):
            self.path = '/index.html'
        elif re.fullmatch(r'/(campus-[a-f0-9]{16}\.glb|tour-[a-f0-9]{16}\.js)', path):
            self.path = path+'.gz'
        else:
            self.send_error(404)
            return
        return super().send_head()

    def guess_type(self, path):
        if path.endswith('.js.gz'):
            return 'application/javascript'
        if path.endswith('.glb.gz'):
            return 'model/gltf-binary'
        return super().guess_type(path)

    def end_headers(self):
        if self.path.endswith('.gz'):
            self.send_header('Content-Encoding','gzip')
        self.send_header('Cache-Control','no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    url = 'http://127.0.0.1:18784/'
    if not (SITE/'index.html').is_file():
        raise SystemExit('Run python start.py first')
    with ThreadingHTTPServer(('127.0.0.1',18784), Local) as http:
        threading.Thread(target=http.serve_forever,daemon=True).start()
        print(url, flush=True)
        if '--open' in sys.argv:
            webbrowser.open(url)
        try:
            asyncio.run(server.main())
        except KeyboardInterrupt:
            pass
