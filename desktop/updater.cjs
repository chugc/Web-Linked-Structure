'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// chugc.bond is the canonical public home. chugc.bond keeps working and
// stays listed as a second accepted origin so a build made before the move can still
// sync after the old address starts redirecting.
const UPDATE_ORIGIN = 'https://chugc.bond/';
const UPDATE_FALLBACK_ORIGINS = ['https://web.chugc.workers.dev/'];
const MAX_FILES = 500;
const MAX_TOTAL_BYTES = 30 * 1024 * 1024;
const MAX_MANIFEST_BYTES = 512 * 1024;

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function isSafeRelativePath(rel) {
  if (typeof rel !== 'string' || !rel || rel.length > 240) return false;
  if (!/^[A-Za-z0-9_./-]+$/.test(rel) || rel.startsWith('/') || rel.endsWith('/')) return false;
  const parts = rel.split('/');
  return parts.every(part => part.length > 0 && !part.startsWith('.'));
}

function validateManifest(manifest) {
  if (!manifest || typeof manifest !== 'object' || manifest.version !== 1 || !Array.isArray(manifest.files)) {
    throw new Error('Invalid offline manifest format');
  }
  if (manifest.files.length < 1 || manifest.files.length > MAX_FILES) {
    throw new Error('Offline manifest file count out of bounds');
  }
  const seen = new Set();
  let totalBytes = 0;
  let hasIndex = false;
  for (const entry of manifest.files) {
    if (!entry || typeof entry !== 'object' || !isSafeRelativePath(entry.path)) {
      throw new Error('Unsafe path in offline manifest');
    }
    if (seen.has(entry.path)) throw new Error('Duplicate path in offline manifest');
    seen.add(entry.path);
    if (!Number.isInteger(entry.size) || entry.size < 0 || entry.size > MAX_TOTAL_BYTES) {
      throw new Error('Invalid file size in offline manifest');
    }
    if (typeof entry.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      throw new Error('Invalid file sha256 in offline manifest');
    }
    totalBytes += entry.size;
    if (totalBytes > MAX_TOTAL_BYTES) throw new Error('Offline manifest exceeds size budget');
    if (entry.path === 'index.html') hasIndex = true;
  }
  if (!hasIndex) throw new Error('Offline manifest missing index.html');
  return manifest;
}

function readManifestHash(rootDir) {
  try {
    const raw = fs.readFileSync(path.join(rootDir, 'offline-manifest.json'));
    const parsed = validateManifest(JSON.parse(raw.toString('utf8')));
    return sha256(Buffer.from(JSON.stringify(parsed)));
  } catch {
    return null;
  }
}

function matchingLocalBytes(roots, relPath, size, expectedHash) {
  for (const rootDir of roots) {
    if (!rootDir) continue;
    try {
      const candidate = path.resolve(rootDir, relPath);
      if (!candidate.startsWith(path.resolve(rootDir) + path.sep)) continue;
      const stat = fs.statSync(candidate);
      if (!stat.isFile() || stat.size !== size) continue;
      const data = fs.readFileSync(candidate);
      if (data.length === size && sha256(data) === expectedHash) return data;
    } catch {}
  }
  return null;
}

function acceptedOrigins() {
  return [UPDATE_ORIGIN, ...UPDATE_FALLBACK_ORIGINS];
}

async function fetchBytes(url, fetcher, maxBytes) {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !acceptedOrigins().includes(parsed.origin + '/')) {
    throw new Error('Refusing non-canonical update URL');
  }
  const res = await fetcher(url, {
    method: 'GET',
    redirect: 'error',
    headers: {'Cache-Control': 'no-cache'},
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} fetching ${parsed.pathname}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) throw new Error('Update response exceeded byte limit');
  return buf;
}

function createSiteUpdater({bundledRoot, userDataDir, fetcher = fetch}) {
  const storeDir = path.join(userDataDir, 'site-updates');
  const stateFile = path.join(storeDir, 'current.json');
  const bundledHash = readManifestHash(bundledRoot);
  let activeRoot = bundledRoot;
  let activeSlot = null;
  let activeHash = bundledHash;
  let syncing = null;

  try {
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
    if ((state.slot === 'site-a' || state.slot === 'site-b') && state.bundledHash === bundledHash) {
      const slotDir = path.join(storeDir, state.slot);
      const slotHash = readManifestHash(slotDir);
      if (slotHash && slotHash === state.manifestHash && fs.existsSync(path.join(slotDir, 'index.html'))) {
        activeRoot = slotDir;
        activeSlot = state.slot;
        activeHash = slotHash;
      }
    }
  } catch {}

  async function sync() {
    if (syncing) return syncing;
    syncing = (async () => {
      const rawManifest = await fetchBytes(UPDATE_ORIGIN + 'offline-manifest.json', fetcher, MAX_MANIFEST_BYTES);
      const manifest = validateManifest(JSON.parse(rawManifest.toString('utf8')));
      const canonical = Buffer.from(JSON.stringify(manifest));
      const nextHash = sha256(canonical);
      if (nextHash === activeHash) return {updated: false, activeRoot};

      const nextSlot = activeSlot === 'site-a' ? 'site-b' : 'site-a';
      const stageDir = path.join(storeDir, nextSlot);
      fs.rmSync(stageDir, {recursive: true, force: true});
      fs.mkdirSync(stageDir, {recursive: true});

      const localSources = activeRoot === bundledRoot ? [bundledRoot] : [activeRoot, bundledRoot];
      for (const entry of manifest.files) {
        const dest = path.resolve(stageDir, entry.path);
        if (!dest.startsWith(path.resolve(stageDir) + path.sep)) {
          throw new Error('Resolved path escaped staging directory');
        }
        let bytes = matchingLocalBytes(localSources, entry.path, entry.size, entry.sha256);
        if (!bytes) {
          bytes = await fetchBytes(UPDATE_ORIGIN + entry.path, fetcher, entry.size);
          if (bytes.length !== entry.size || sha256(bytes) !== entry.sha256) {
            throw new Error(`Checksum mismatch for ${entry.path}`);
          }
        }
        fs.mkdirSync(path.dirname(dest), {recursive: true});
        fs.writeFileSync(dest, bytes);
      }

      fs.writeFileSync(path.join(stageDir, 'offline-manifest.json'), canonical.toString('utf8') + '\n');
      const tmpState = stateFile + '.tmp';
      fs.mkdirSync(storeDir, {recursive: true});
      fs.writeFileSync(tmpState, JSON.stringify({
        slot: nextSlot,
        manifestHash: nextHash,
        bundledHash,
        updatedAt: new Date().toISOString(),
      }) + '\n');
      fs.renameSync(tmpState, stateFile);

      activeRoot = stageDir;
      activeSlot = nextSlot;
      activeHash = nextHash;
      return {updated: true, activeRoot, files: manifest.files.length};
    })();
    try {
      return await syncing;
    } finally {
      syncing = null;
    }
  }

  return {
    getActiveRoot: () => activeRoot,
    sync,
  };
}

module.exports = {UPDATE_ORIGIN, UPDATE_FALLBACK_ORIGINS, acceptedOrigins, isSafeRelativePath, validateManifest, createSiteUpdater};
