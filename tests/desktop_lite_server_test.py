import http.client
import pathlib
import sys
import tempfile
import threading
import unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'desktop-lite' / 'linux'))
from server import AssetServer, resolve_asset


class AssetServerTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix='chugc-lite-server-')
        self.root = pathlib.Path(self.temp.name) / 'site'
        self.root.mkdir()
        (self.root / 'index.html').write_text('<h1>Bundled site</h1>')
        (self.root / 'assets').mkdir()
        (self.root / 'assets/test.js').write_text('/* public script */')
        self.private = pathlib.Path(self.temp.name) / 'profile.txt'
        self.private.write_text('private profile data must not be served')
        (self.root / 'symlink.txt').symlink_to(self.private)
        self.server = AssetServer(self.root, ('127.0.0.1', 0))
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()
        self.thread.join()
        self.temp.cleanup()

    def request(self, path='/', method='GET', host='127.0.0.1:19829'):
        connection = http.client.HTTPConnection('127.0.0.1', self.server.server_address[1], timeout=3)
        connection.request(method, path, headers={'Host': host})
        response = connection.getresponse()
        body = response.read()
        headers = dict(response.getheaders())
        status = response.status
        connection.close()
        return status, body, headers

    def test_serves_only_public_files_with_safe_headers(self):
        status, body, headers = self.request()
        self.assertEqual(status, 200)
        self.assertIn(b'Bundled site', body)
        self.assertEqual(headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(headers['Cache-Control'], 'no-store')
        self.assertNotIn('Access-Control-Allow-Origin', headers)
        self.assertNotIn('Python', headers['Server'])
        self.assertEqual(self.request('/assets/test.js?version=1')[0], 200)
        status, body, headers = self.request(method='HEAD')
        self.assertEqual(status, 200)
        self.assertEqual(body, b'')
        self.assertGreater(int(headers['Content-Length']), 0)

    def test_no_listing_traversal_profile_symlink_or_write_api(self):
        for path in ['/assets/', '/../profile.txt', '/%2e%2e/profile.txt', '/symlink.txt', '/.git/config', '/assets/../index.html', '/%5c../profile.txt']:
            self.assertEqual(self.request(path)[0], 404, path)
            self.assertIsNone(resolve_asset(self.root, path), path)
        for method in ['POST', 'PUT', 'DELETE', 'OPTIONS']:
            self.assertEqual(self.request(method=method)[0], 501, method)
        self.assertEqual(self.private.read_text(), 'private profile data must not be served')

    def test_rejects_dns_rebinding_and_absolute_uri_requests(self):
        for host in ['evil.example', 'localhost:19829', '127.0.0.1:9999', '127.0.0.1:19829.evil.example']:
            self.assertEqual(self.request(host=host)[0], 403)
        self.assertEqual(self.request('http://evil.example/index.html')[0], 404)


if __name__ == '__main__':
    unittest.main()
