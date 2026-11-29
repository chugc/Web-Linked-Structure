"""SHA-256 verified online site snapshot updater for CHUGC Study Portal Lite."""
import hashlib
import json
import pathlib
import re
import shutil
import urllib.error
import urllib.parse
import urllib.request

UPDATE_ORIGIN = 'https://chugc.bond/'
# Kept so a build made before the move keeps syncing once the old host redirects.
UPDATE_FALLBACK_ORIGINS = ('https://web.chugc.workers.dev/',)
MAX_FILES = 500
MAX_TOTAL_BYTES = 30 * 1024 * 1024
MAX_MANIFEST_BYTES = 512 * 1024
SAFE_PATH_RE = re.compile(r'^[A-Za-z0-9_./-]+$')
SHA256_RE = re.compile(r'^[a-f0-9]{64}$')


class _NoRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, 'Redirects are disallowed for site updates', headers, fp)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def is_safe_relative_path(rel: str) -> bool:
    if not isinstance(rel, str) or not rel or len(rel) > 240:
        return False
    if not SAFE_PATH_RE.fullmatch(rel) or rel.startswith('/') or rel.endswith('/'):
        return False
    parts = rel.split('/')
    return all(part and not part.startswith('.') for part in parts)


def validate_manifest(manifest):
    if not isinstance(manifest, dict) or manifest.get('version') != 1 or type(manifest.get('files')) is not list:
        raise ValueError('Invalid offline manifest format')
    files = manifest['files']
    if not (1 <= len(files) <= MAX_FILES):
        raise ValueError('Offline manifest file count out of bounds')
    seen = set()
    total = 0
    has_index = False
    for entry in files:
        if not isinstance(entry, dict):
            raise ValueError('Invalid manifest entry')
        path = entry.get('path')
        size = entry.get('size')
        digest = entry.get('sha256')
        if not is_safe_relative_path(path) or path in seen:
            raise ValueError('Unsafe or duplicate path in offline manifest')
        seen.add(path)
        if type(size) is not int or size < 0 or size > MAX_TOTAL_BYTES:
            raise ValueError('Invalid file size in offline manifest')
        if not isinstance(digest, str) or not SHA256_RE.fullmatch(digest):
            raise ValueError('Invalid sha256 in offline manifest')
        total += size
        if total > MAX_TOTAL_BYTES:
            raise ValueError('Offline manifest exceeds size budget')
        if path == 'index.html':
            has_index = True
    if not has_index:
        raise ValueError('Offline manifest missing index.html')
    return manifest


def _manifest_hash(root_dir: pathlib.Path):
    try:
        raw = (root_dir / 'offline-manifest.json').read_bytes()
        parsed = validate_manifest(json.loads(raw.decode('utf-8')))
        canonical = json.dumps(parsed, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        return sha256_bytes(canonical)
    except Exception:
        return None


def _default_fetch(url: str, max_bytes: int) -> bytes:
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme != 'https' or f'{parsed.scheme}://{parsed.netloc}/' not in (UPDATE_ORIGIN, *UPDATE_FALLBACK_ORIGINS):
        raise ValueError('Refusing non-canonical update URL')
    opener = urllib.request.build_opener(_NoRedirectHandler)
    req = urllib.request.Request(url, headers={'Cache-Control': 'no-cache', 'User-Agent': 'CHUGC-Study-Portal-Lite/1.0'})
    with opener.open(req, timeout=20) as resp:
        if resp.status != 200:
            raise RuntimeError(f'HTTP {resp.status}')
        data = resp.read(max_bytes + 1)
        if len(data) > max_bytes:
            raise ValueError('Update response exceeded byte limit')
        return data


class SiteUpdater:
    def __init__(self, bundled_root, profile_dir, fetcher=_default_fetch):
        self.bundled_root = pathlib.Path(bundled_root).resolve()
        self.store_dir = pathlib.Path(profile_dir).resolve() / 'site-updates'
        self.state_file = self.store_dir / 'current.json'
        self.fetcher = fetcher
        self.bundled_hash = _manifest_hash(self.bundled_root)
        self.active_root = self.bundled_root
        self.active_slot = None
        self.active_hash = self.bundled_hash
        self._load_state()

    def _load_state(self):
        try:
            state = json.loads(self.state_file.read_text(encoding='utf-8'))
            slot = state.get('slot')
            if slot in ('site-a', 'site-b') and state.get('bundledHash') == self.bundled_hash:
                slot_dir = (self.store_dir / slot).resolve()
                slot_hash = _manifest_hash(slot_dir)
                if slot_hash and slot_hash == state.get('manifestHash') and (slot_dir / 'index.html').is_file():
                    self.active_root = slot_dir
                    self.active_slot = slot
                    self.active_hash = slot_hash
        except Exception:
            pass

    def _local_match(self, rel_path: str, size: int, expected_hash: str):
        sources = [self.bundled_root] if self.active_root == self.bundled_root else [self.active_root, self.bundled_root]
        for root_dir in sources:
            try:
                candidate = (root_dir / rel_path).resolve()
                if root_dir not in candidate.parents or not candidate.is_file():
                    continue
                if candidate.stat().st_size != size:
                    continue
                data = candidate.read_bytes()
                if len(data) == size and sha256_bytes(data) == expected_hash:
                    return data
            except OSError:
                continue
        return None

    def sync(self):
        raw_manifest = self.fetcher(UPDATE_ORIGIN + 'offline-manifest.json', MAX_MANIFEST_BYTES)
        manifest = validate_manifest(json.loads(raw_manifest.decode('utf-8')))
        canonical = json.dumps(manifest, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
        next_hash = sha256_bytes(canonical)
        if next_hash == self.active_hash:
            return False, self.active_root

        next_slot = 'site-b' if self.active_slot == 'site-a' else 'site-a'
        stage_dir = (self.store_dir / next_slot).resolve()
        if stage_dir.exists():
            shutil.rmtree(stage_dir)
        stage_dir.mkdir(parents=True, exist_ok=True)

        for entry in manifest['files']:
            dest = (stage_dir / entry['path']).resolve()
            if stage_dir not in dest.parents:
                raise ValueError('Resolved path escaped staging directory')
            data = self._local_match(entry['path'], entry['size'], entry['sha256'])
            if data is None:
                data = self.fetcher(UPDATE_ORIGIN + entry['path'], entry['size'])
                if len(data) != entry['size'] or sha256_bytes(data) != entry['sha256']:
                    raise ValueError(f"Checksum mismatch for {entry['path']}")
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)

        (stage_dir / 'offline-manifest.json').write_bytes(canonical + b'\n')
        self.store_dir.mkdir(parents=True, exist_ok=True)
        tmp_state = self.store_dir / 'current.json.tmp'
        tmp_state.write_text(json.dumps({
            'slot': next_slot,
            'manifestHash': next_hash,
            'bundledHash': self.bundled_hash,
        }) + '\n', encoding='utf-8')
        tmp_state.replace(self.state_file)

        self.active_root = stage_dir
        self.active_slot = next_slot
        self.active_hash = next_hash
        return True, self.active_root
