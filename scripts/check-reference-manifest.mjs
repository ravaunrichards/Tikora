import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const manifestPath = fileURLToPath(new URL('../public/reference-manifest.json', import.meta.url));
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
const expectedSources = {
  Reference: { repository: 'Reference', total: 519, totalKey: 'permanent' },
  'Tikora-UI-UX-References': { repository: 'Tikora-UI-UX-References', total: 1014 },
  'Tikora-CoHost-References': { repository: 'Tikora-CoHost-References', total: 11 },
  'Tikora-Multi-Guest-References': { repository: 'Tikora-Multi-Guest-References', total: 9 },
  'Tikora-Live-Streaming-References': { repository: 'Tikora-Live-Streaming-References', total: 1 },
};
const errors = [];
const fail = (message) => errors.push(message);

if (manifest.version !== 1) fail('Unsupported reference manifest version.');
const expectedGeneratedFrom = [
  'ravaunrichards/Reference',
  'ravaunrichards/Tikora-UI-UX-References',
  'ravaunrichards/Tikora-CoHost-References',
  'ravaunrichards/Tikora-Multi-Guest-References',
  'ravaunrichards/Tikora-Live-Streaming-References',
  'ravaunrichards/Tikora-Messaging-References',
  'ravaunrichards/Tikora-Authentication-References',
  'ravaunrichards/Tikora-Database-References',
  'ravaunrichards/Tikora-API-References',
  'ravaunrichards/Tikora-Security-References',
  'ravaunrichards/Tikora-Infrastructure-References',
];
if (!Array.isArray(manifest.generatedFrom) ||
    expectedGeneratedFrom.some((name) => !manifest.generatedFrom.includes(name))) {
  fail('Reference manifest must identify the permanent master and category repositories.');
}
if (!Array.isArray(manifest.assets)) {
  fail('Reference manifest assets must be an array.');
  console.error(errors.join('\n'));
  process.exit(1);
}

const sourceCounts = new Map();
const categoryCounts = new Map();
const uniqueAssets = new Set();
let totalBytes = 0;

for (const [index, asset] of manifest.assets.entries()) {
  const label = 'Asset #' + (index + 1);
  const source = expectedSources[asset.source];
  if (!source) {
    fail(label + ' has an unknown source repository.');
    continue;
  }

  sourceCounts.set(asset.source, (sourceCounts.get(asset.source) ?? 0) + 1);
  if (typeof asset.path !== 'string' || !asset.path || asset.path.startsWith('/') ||
      asset.path.split('/').some((part) => part === '..' || part === '.' || !part)) {
    fail(label + ' has an unsafe or invalid source path.');
  } else {
    const key = asset.source + ':' + asset.path;
    if (uniqueAssets.has(key)) fail('Duplicate source asset: ' + key);
    uniqueAssets.add(key);
  }

  if (typeof asset.category !== 'string' || !asset.category.trim()) {
    fail(label + ' is missing its collection category.');
  } else {
    categoryCounts.set(asset.category, (categoryCounts.get(asset.category) ?? 0) + 1);
  }
  if (typeof asset.name !== 'string' || !asset.name.trim()) fail(label + ' is missing its display name.');
  if (!Number.isSafeInteger(asset.bytes) || asset.bytes <= 0) fail(label + ' has an invalid byte size.');
  else totalBytes += asset.bytes;

  const permanentPath = asset.permanentPath ?? asset.path;
  const permanentRepository = asset.permanentRepository ?? source.repository;
  if (asset.source === 'Reference') {
    if (!/^[0-9a-f]{40}$/.test(asset.sourceBlobSha ?? '')) fail(label + ' is missing its original source blob SHA.');
    if (!['available', 'source-unavailable'].includes(asset.availability)) fail(label + ' must declare whether its original source image is available.');
    if (asset.availability === 'available' && (!asset.permanentRepository || asset.permanentRepository === 'Reference')) fail(label + ' must use a verified permanent category copy when available.');
    if (asset.availability === 'source-unavailable' && asset.permanentRepository !== 'Reference') fail(label + ' has an inconsistent unavailable-source marker.');
    if (!asset.originalRawUrl?.startsWith('https://raw.githubusercontent.com/ravaunrichards/Reference/')) fail(label + ' must preserve its original Reference source URL.');
  } else if (asset.originalSource !== 'Temporary-Reference' || asset.permanentRepository !== asset.source || typeof asset.permanentPath !== 'string') {
    fail(label + ' is missing its permanent destination or original-source provenance.');
  }
  const expectedPrefix = '/ravaunrichards/' + permanentRepository + '/main/';
  for (const [field, host, prefix] of [
    ['rawUrl', 'raw.githubusercontent.com', expectedPrefix],
    ['htmlUrl', 'github.com', expectedPrefix.replace('/main/', '/blob/main/')],
  ]) {
    try {
      const url = new URL(asset[field]);
      if (url.protocol !== 'https:' || url.hostname !== host ||
          !url.pathname.startsWith(prefix) ||
          decodeURIComponent(url.pathname.slice(prefix.length)) !== permanentPath) {
        fail(label + ' has an invalid ' + field + ' for ' + asset.source + '.');
      }
    } catch {
      fail(label + ' has a missing or malformed ' + field + '.');
    }
  }
}

if (manifest.assets.length !== manifest.totals?.total) {
  fail('Asset count does not match manifest.totals.total.');
}
for (const [sourceName, source] of Object.entries(expectedSources)) {
  const actual = sourceCounts.get(sourceName) ?? 0;
  const totalKey = source.totalKey ?? null;
  if (actual !== source.total || (totalKey && actual !== manifest.totals?.[totalKey])) {
    fail(sourceName + ' asset count does not match its expected and declared totals.');
  }
}
if (totalBytes !== manifest.totals?.bytes) fail('Asset byte total does not match manifest.totals.bytes.');

const declaredCategories = manifest.categoryTotals ?? {};
const actualCategories = Object.fromEntries([...categoryCounts.entries()].sort(([a], [b]) => a.localeCompare(b)));
const expectedCategories = Object.fromEntries(Object.entries(declaredCategories).sort(([a], [b]) => a.localeCompare(b)));
if (JSON.stringify(actualCategories) !== JSON.stringify(expectedCategories)) {
  fail('Category totals do not match the indexed assets.');
}

if (errors.length) {
  console.error('Reference manifest integrity check failed:');
  for (const error of errors) console.error(' - ' + error);
  process.exit(1);
}

console.log(
  'Verified ' + manifest.assets.length + ' unique reference assets; ' +
  manifest.assets.filter((asset) => asset.availability === 'available').length + ' load from verified permanent sources and ' +
  manifest.assets.filter((asset) => asset.availability === 'source-unavailable').length + ' retain explicit upstream recovery status; ' +
  totalBytes + ' bytes and ' + categoryCounts.size + ' collections are consistent.',
);
