import hashlib
import http.client
import json
import pathlib
import sys
import tempfile
import threading
import unittest
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / 'desktop-lite' / 'linux'))
from server import AssetServer, resolve_asset
from updater import UPDATE_ORIGIN, SiteUpdater, is_safe_relative_path, validate_manifest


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


class SiteUpdaterTests(unittest.TestCase):
    def test_verified_sync_reuses_unchanged_files_and_rejects_tampering(self):
        self.assertEqual(UPDATE_ORIGIN, 'https://web.chugc.workers.dev/')
        for ok in ['index.html', 'assets/style.css', 'assets/fonts/OFL.txt']:
            self.assertTrue(is_safe_relative_path(ok))
        for bad in ['', '/index.html', '../secret', 'assets/../x', '.git/config', 'assets\\app.js', 'assets/']:
            self.assertFalse(is_safe_relative_path(bad))

        with tempfile.TemporaryDirectory(prefix='chugc-lite-updater-') as tmp:
            base = pathlib.Path(tmp)
            bundled = base / 'bundled'
            profile = base / 'profile'
            (bundled / 'assets').mkdir(parents=True)
            index_v1 = b'<h1>v1</h1>'
            style_v1 = b'body{color:#111}'
            h = lambda b: hashlib.sha256(b).hexdigest()
            (bundled / 'index.html').write_bytes(index_v1)
            (bundled / 'assets/style.css').write_bytes(style_v1)
            manifest_v1 = {'version': 1, 'files': [
                {'path': 'assets/style.css', 'size': len(style_v1), 'sha256': h(style_v1)},
                {'path': 'index.html', 'size': len(index_v1), 'sha256': h(index_v1)},
            ]}
            (bundled / 'offline-manifest.json').write_text(json.dumps(manifest_v1))

            index_v2 = b'<h1>v2 updated</h1>'
            manifest_v2 = {'version': 1, 'files': [
                {'path': 'assets/style.css', 'size': len(style_v1), 'sha256': h(style_v1)},
                {'path': 'index.html', 'size': len(index_v2), 'sha256': h(index_v2)},
            ]}
            calls = []

            def fake_fetch(url, max_bytes):
                calls.append(url)
                if url == UPDATE_ORIGIN + 'offline-manifest.json':
                    return json.dumps(manifest_v2).encode('utf-8')
                if url == UPDATE_ORIGIN + 'index.html':
                    return index_v2
                raise AssertionError('Unexpected URL ' + url)

            updater = SiteUpdater(bundled, profile, fetcher=fake_fetch)
            updated, active = updater.sync()
            self.assertTrue(updated)
            self.assertEqual(calls, [UPDATE_ORIGIN + 'offline-manifest.json', UPDATE_ORIGIN + 'index.html'])
            self.assertEqual((active / 'index.html').read_bytes(), index_v2)
            self.assertEqual((active / 'assets/style.css').read_bytes(), style_v1)

            restarted = SiteUpdater(bundled, profile, fetcher=fake_fetch)
            self.assertEqual((restarted.active_root / 'index.html').read_bytes(), index_v2)

            bad_manifest = {'version': 1, 'files': [{'path': 'index.html', 'size': 4, 'sha256': 'a' * 64}]}
            tampered = SiteUpdater(bundled, profile, fetcher=lambda url, _m: json.dumps(bad_manifest).encode() if url.endswith('.json') else b'nope')
            with self.assertRaises(ValueError):
                tampered.sync()
            self.assertEqual((tampered.active_root / 'index.html').read_bytes(), index_v2)
            with self.assertRaises(ValueError):
                validate_manifest({'version': 1, 'files': [{'path': '../evil', 'size': 1, 'sha256': 'a' * 64}]})


if __name__ == '__main__':
    unittest.main()
