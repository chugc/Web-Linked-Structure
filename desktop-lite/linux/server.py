"""Serve public bundled assets, never profiles, directory listings or a write API."""
import http.server
import mimetypes
import pathlib
import re
from urllib.parse import unquote, urlsplit

HOST = '127.0.0.1:19829'


def resolve_asset(root, request_path):
    try:
        parsed = urlsplit(request_path)
        if parsed.scheme or parsed.netloc or not parsed.path.startswith('/'):
            return None
        path = unquote(parsed.path, errors='strict').lstrip('/') or 'index.html'
        if not re.fullmatch(r'[A-Za-z0-9_./-]+', path):
            return None
        if any(part.startswith('.') for part in path.split('/')):
            return None
        root = pathlib.Path(root).resolve()
        file = (root / path).resolve()
        if root not in file.parents or not file.is_file():
            return None
        return file
    except (ValueError, OSError, UnicodeError):
        return None


class AssetHandler(http.server.BaseHTTPRequestHandler):
    server_version = 'CHUGC-Lite'
    sys_version = ''

    def log_message(self, *args):
        pass

    def do_GET(self):
        self.serve_asset(False)

    def do_HEAD(self):
        self.serve_asset(True)

    def serve_asset(self, head):
        if self.headers.get('Host') != HOST:
            self.send_error(403)
            return
        file = resolve_asset(self.server.site_root, self.path)
        if file is None:
            self.send_error(404)
            return
        try:
            data = file.read_bytes()
        except OSError:
            self.send_error(404)
            return
        content_type = mimetypes.guess_type(str(file))[0] or 'application/octet-stream'
        if file.suffix in ('.html', '.css', '.js', '.txt', '.csv'):
            content_type += '; charset=utf-8'
        self.send_response(200)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(data)))
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.end_headers()
        if not head:
            self.wfile.write(data)


class AssetServer(http.server.ThreadingHTTPServer):
    daemon_threads = True

    def __init__(self, root, address=('127.0.0.1', 19829)):
        self.site_root = pathlib.Path(root)
        # Bind failure is fatal; never load another process's content on this port.
        super().__init__(address, AssetHandler)
