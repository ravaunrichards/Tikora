import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(process.cwd(), 'audio-library');
const states = ['originals', 'approved', 'processed', 'previews', 'rejected'];
const requiredRecords = ['licenses', 'attributions', 'checksums', 'version-history', 'metadata/assets'];

test('central audio library defines exactly 17 unique canonical categories', () => {
  const registry = JSON.parse(readFileSync(join(root, 'categories.json'), 'utf8'));
  assert.equal(registry.categories.length, 17);
  const ids = registry.categories.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z][a-z0-9_]*$/);
});

test('each lifecycle state has a folder for every canonical category', () => {
  const registry = JSON.parse(readFileSync(join(root, 'categories.json'), 'utf8'));
  for (const state of states) {
    assert.ok(existsSync(join(root, state)));
    for (const { id } of registry.categories) assert.ok(existsSync(join(root, state, id)), `Missing ${state}/${id}`);
  }
});

test('provenance, licence, attribution, checksum and version records have dedicated locations', () => {
  for (const path of requiredRecords) assert.ok(existsSync(join(root, path)), `Missing ${path}`);
  for (const path of ['metadata/manifest.json','metadata/asset-record.schema.json','metadata/asset-record.template.json','.gitignore']) {
    assert.ok(existsSync(join(root, path)), `Missing ${path}`);
  }
});

test('manifest records, when present, have unique UUIDs and checksums with source provenance', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'metadata/manifest.json'), 'utf8'));
  assert.ok(Array.isArray(manifest.assets));
  const ids = new Set();
  const hashes = new Set();
  const registry = JSON.parse(readFileSync(join(root, 'categories.json'), 'utf8'));
  const categoryIds = new Set(registry.categories.map((item) => item.id));
  for (const asset of manifest.assets) {
    assert.match(asset.asset_id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    assert.ok(!ids.has(asset.asset_id), `Duplicate asset ID: ${asset.asset_id}`);
    ids.add(asset.asset_id);
    assert.ok(asset.categories?.length > 0);
    for (const category of asset.categories) assert.ok(categoryIds.has(category));
    assert.ok(asset.source?.original_filename, `Missing original filename for ${asset.asset_id}`);
    assert.match(asset.source?.source_page_url ?? '', /^https:\/\//);
    assert.match(asset.file?.sha256 ?? '', /^[a-f0-9]{64}$/);
    assert.ok(!hashes.has(asset.file.sha256), `Duplicate SHA-256: ${asset.file.sha256}`);
    hashes.add(asset.file.sha256);
    assert.ok(asset.file?.storage_path);
    assert.ok(asset.rights?.license_name);
    assert.ok(['pending', 'approved', 'verified', 'rejected'].includes(asset.status));
    assert.ok(Number.isInteger(asset.version?.version_number) && asset.version.version_number > 0);
  }
});

test('audio library folders do not contain checked-in media binaries', () => {
  const mediaExtensions = new Set(['.wav','.wave','.mp3','.ogg','.oga','.flac','.m4a','.aac','.aiff','.aif','.wma','.opus','.caf']);
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile()) assert.ok(!mediaExtensions.has(entry.name.slice(entry.name.lastIndexOf('.')).toLowerCase()), `Audio binary must not be committed: ${path}`);
    }
  }
  walk(root);
});
