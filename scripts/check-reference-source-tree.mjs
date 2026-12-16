import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const errors = [];
const fail = (message) => errors.push(message);

const manifest = JSON.parse(read('../public/reference-manifest.json'));
const app = read('../src/App.tsx');
const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
const generatedFrom = new Set(manifest.generatedFrom ?? []);

if (assets.length !== 1554) fail('Reference manifest must contain exactly 1,554 assets.');
if (manifest.totals?.total !== 1554) fail('Reference manifest total does not match its asset records.');

const referenceAssets = assets.filter((asset) => asset.source === 'Reference');
if (referenceAssets.length !== 519 || manifest.totals?.permanent !== 519) {
  fail('Permanent Reference source count must remain 519.');
}

const migratedAssets = assets.filter((asset) => asset.originalSource === 'Temporary-Reference');
if (migratedAssets.length !== 1035 || manifest.totals?.migrated !== 1035) {
  fail('Migrated temporary-reference asset count must remain 1,035.');
}

const expectedPermanentSources = [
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
for (const source of expectedPermanentSources) {
  if (!generatedFrom.has(source)) fail('Permanent reference source is missing from generatedFrom: ' + source);
}

const sourceCounts = new Map();
const permanentPaths = new Set();
const folderPaths = new Set();
for (const asset of assets) {
  if (!asset.source || !generatedFrom.has('ravaunrichards/' + asset.source)) {
    fail('Asset source is not represented in the permanent source index: ' + asset.path);
  }
  sourceCounts.set(asset.source, (sourceCounts.get(asset.source) ?? 0) + 1);

  if (typeof asset.rawUrl !== 'string' ||
      !asset.rawUrl.startsWith('https://raw.githubusercontent.com/') ||
      typeof asset.htmlUrl !== 'string' ||
      !asset.htmlUrl.startsWith('https://github.com/')) {
    fail('Asset does not have valid permanent GitHub URLs: ' + asset.path);
  }
  if (asset.rawUrl.includes('Temporary-Reference') || asset.htmlUrl.includes('Temporary-Reference')) {
    fail('Temporary intake URL remains active in the Reference Vault manifest: ' + asset.path);
  }

  const parts = String(asset.path ?? '').split('/');
  for (let depth = 1; depth < parts.length; depth += 1) {
    folderPaths.add(parts.slice(0, depth).join('/'));
  }
}

for (const asset of migratedAssets) {
  if (asset.source === 'Temporary-Reference' ||
      asset.permanentRepository !== asset.source ||
      typeof asset.originalPath !== 'string' || !asset.originalPath ||
      typeof asset.permanentPath !== 'string' || !asset.permanentPath ||
      asset.rawUrl !== 'https://raw.githubusercontent.com/ravaunrichards/' +
        asset.permanentRepository + '/main/' + asset.permanentPath ||
      asset.htmlUrl !== 'https://github.com/ravaunrichards/' +
        asset.permanentRepository + '/blob/main/' + asset.permanentPath) {
    fail('Migrated asset has missing provenance or an invalid permanent destination: ' + asset.path);
  }
}

if (folderPaths.size < 10) fail('Reference manifest no longer contains the expected nested source folders.');

if (!app.includes('const [referenceFolder, setReferenceFolder]') ||
    !app.includes('const referenceFolders = useMemo') ||
    !app.includes("asset.path.startsWith(referenceFolder + '/')") ||
    !app.includes('className="reference-asset-path"')) {
  fail('Reference Vault must expose nested source-folder filtering and each asset\'s original path.');
}

if (errors.length) {
  console.error('Reference source mapping check failed:');
  for (const error of [...new Set(errors)]) console.error(' - ' + error);
  process.exit(1);
}

console.log(
  'Verified 1,554 manifest assets, 519 permanent Reference assets, 1,035 migrated assets, ' +
  expectedPermanentSources.length + ' permanent source repositories, ' + folderPaths.size +
  ' original folder paths, permanent-only URLs, provenance, and Reference Vault navigation.',
);
