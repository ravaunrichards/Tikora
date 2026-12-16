import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const errors = [];
const fail = (message) => errors.push(message);

const manifest = JSON.parse(read('../public/reference-manifest.json'));
const intake = JSON.parse(read('../public/reference-intake-manifest.json'));
const app = read('../src/App.tsx');
const data = read('../src/data.ts');
const assets = Array.isArray(manifest.assets) ? manifest.assets : [];
const intakeAssets = Array.isArray(intake.assets) ? intake.assets : [];
const generatedFrom = new Set(manifest.generatedFrom ?? []);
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
const expectedIntake = {
  'Temporary-References-1': { count: 1086, commit: '2a7508747ebe819e2d6b6c5df0927b999787bc00' },
  'Temporary-References-2': { count: 445, commit: '5242fc8fec3740445a1653c4219382cd77ec6200' },
};
if (assets.length !== 1554 || manifest.totals?.total !== 1554) fail('Permanent/category manifest must retain all 1,554 existing assets.');
if (assets.filter((asset) => asset.source === 'Reference').length !== 519 || manifest.totals?.permanent !== 519) fail('Permanent Reference source count must remain 519.');
const referenceAssets = assets.filter((asset) => asset.source === 'Reference');
if (referenceAssets.filter((asset) => asset.availability === 'available').length !== 438 ||
    referenceAssets.filter((asset) => asset.availability === 'source-unavailable').length !== 81) {
  fail('Reference source recovery must report 438 verified permanent copies and 81 explicitly unavailable upstream records.');
}
if (assets.filter((asset) => asset.originalSource === 'Temporary-Reference').length !== 1035 || manifest.totals?.migrated !== 1035) fail('Migrated category asset count must remain 1,035.');
if (intakeAssets.length !== 1531 || intake.totals?.total !== 1531) fail('Both new intake manifests must expose all 1,531 original source paths.');
for (const source of expectedPermanentSources) if (!generatedFrom.has(source)) fail('Permanent source is missing from generatedFrom: ' + source);
for (const [source, expected] of Object.entries(expectedIntake)) {
  const sourceAssets = intakeAssets.filter((asset) => asset.source === source);
  if (sourceAssets.length !== expected.count) fail(source + ' source count does not match its complete recursive tree.');
  if (intake.sourceRepositories?.find((item) => item.name === 'ravaunrichards/' + source)?.commit !== expected.commit) fail(source + ' pinned source commit is incorrect.');
}
const seen = new Set();
let bytes = 0;
for (const asset of intakeAssets) {
  const key = asset.source + ':' + asset.path;
  if (seen.has(key)) fail('Duplicate intake source path: ' + key);
  seen.add(key);
  if (!expectedIntake[asset.source]) { fail('Unknown intake source: ' + asset.source); continue; }
  if (typeof asset.path !== 'string' || !asset.path || asset.path.startsWith('/') || asset.path.split('/').some((part) => part === '..' || part === '.' || !part)) fail('Unsafe intake path: ' + key);
  if (!Number.isSafeInteger(asset.bytes) || asset.bytes <= 0) fail('Invalid intake file size: ' + key);
  else bytes += asset.bytes;
  if (!/^[0-9a-f]{40}$/.test(asset.sourceBlobSha ?? '')) fail('Missing source Git blob SHA: ' + key);
  if (asset.sourceCommit !== expectedIntake[asset.source].commit) fail('Wrong source commit: ' + key);
  if (!asset.destinationRepository || !asset.destinationPath || !asset.disposition) fail('Missing destination/disposition provenance: ' + key);
  const encoded = String(asset.path).split('/').map(encodeURIComponent).join('/');
  const originalRaw = 'https://raw.githubusercontent.com/ravaunrichards/' + asset.source + '/main/' + encoded;
  const originalHtml = 'https://github.com/ravaunrichards/' + asset.source + '/blob/main/' + encoded;
  const permanentEncoded = String(asset.destinationPath).split('/').map(encodeURIComponent).join('/');
  const raw = 'https://raw.githubusercontent.com/ravaunrichards/' + asset.destinationRepository + '/main/' + permanentEncoded;
  const html = 'https://github.com/ravaunrichards/' + asset.destinationRepository + '/blob/main/' + permanentEncoded;
  if (asset.originalRawUrl !== originalRaw || asset.originalHtmlUrl !== originalHtml) fail('Original source provenance was not preserved: ' + key);
  if (asset.rawUrl !== raw || asset.htmlUrl !== html) fail('Intake asset does not use its permanent destination URL: ' + key);
  if (asset.permanentRepository !== asset.destinationRepository || asset.permanentPath !== asset.destinationPath) fail('Intake asset does not expose its permanent repository identity: ' + key);
  if (asset.availability !== 'available') fail('Intake asset is not marked as available from its permanent repository: ' + key);
  if (asset.rawUrl.includes('/ravaunrichards/Temporary-References-')) fail('Runtime intake URL still depends on a temporary repository: ' + key);
}
if (bytes !== intake.totals?.bytes) fail('Intake source byte total does not match its file records.');
if (manifest.totals?.total + intake.totals?.total !== 3085) fail('Combined reference catalogue must expose 3,085 source paths.');
if (intake.totals?.bySource?.['Temporary-References-1'] !== 1086 || intake.totals?.bySource?.['Temporary-References-2'] !== 445) fail('Intake source summary counts are inconsistent.');
if (!app.includes("fetch('/reference-intake-manifest.json')") || !app.includes('const referenceSources = useMemo') || !app.includes("['All', ...referenceSources]") || !app.includes('asset.permanentRepository ?? asset.destinationRepository ?? asset.source')) fail('Reference Vault must load and expose every permanent source repository dynamically.');
if (data.includes('raw.githubusercontent.com/ravaunrichards/Temporary-Reference/')) fail('Runtime feature artwork must use permanent category repositories or bundled production assets.');
if (data.includes('github.com/ravaunrichards/Temporary-Reference/blob/')) fail('Runtime feature links must not open temporary reference repositories.');
const runtimeImageUrls = [...data.matchAll(/https:\/\/raw\.githubusercontent\.com\/ravaunrichards\/([^/]+)\/main\/([^'"\s]+)/g)]
for (const [, repository, encodedPath] of runtimeImageUrls) {
  let decodedPath
  try { decodedPath = decodeURIComponent(encodedPath) } catch { fail('Malformed encoded feature image path: ' + encodedPath); continue }
  if (!assets.some((asset) => asset.permanentRepository === repository && asset.permanentPath === decodedPath)) {
    fail('Feature image URL is not present in the permanent asset manifest: ' + repository + '/' + decodedPath)
  }
}
const runtimeSourceUrls = [...data.matchAll(/https:\/\/github\.com\/ravaunrichards\/([^/]+)\/blob\/main\/([^'"\s]+)/g)]
for (const [, repository, encodedPath] of runtimeSourceUrls) {
  let decodedPath
  try { decodedPath = decodeURIComponent(encodedPath) } catch { fail('Malformed encoded feature source path: ' + encodedPath); continue }
  if (!assets.some((asset) => asset.permanentRepository === repository && asset.permanentPath === decodedPath)) {
    fail('Feature source URL is not present in the permanent asset manifest: ' + repository + '/' + decodedPath)
  }
}
for (const assetPath of [
  '/assets/library/gifts/gifter-rewards-sheet.png',
  '/assets/library/badges/gifter-badge-progressions.png',
]) {
  if (!data.includes(assetPath)) fail('Missing bundled feature artwork reference: ' + assetPath);
  try { read('../public' + assetPath); } catch { fail('Missing bundled feature artwork file: ' + assetPath); }
}
if (!app.includes('Promise.allSettled([') || !app.includes('reference-image-fallback') || !app.includes("asset.availability === 'source-unavailable'")) fail('Reference Vault must load available catalogues independently and show an explicit fallback for unavailable source images.');
if (!app.includes("const enigmaAvatarReference = '/assets/library/avatars/enigma-avatar.png'")) fail('Production avatar must not point to a temporary intake URL.');

const folderPaths = new Set();
for (const asset of [...assets, ...intakeAssets]) {
  const parts = String(asset.path ?? '').split('/');
  for (let depth = 1; depth < parts.length; depth += 1) folderPaths.add(parts.slice(0, depth).join('/'));
}
if (folderPaths.size < 10) fail('Combined reference catalogue no longer contains the expected nested source folders.');
if (errors.length) {
  console.error('Reference source integration check failed:');
  for (const error of [...new Set(errors)]) console.error(' - ' + error);
  process.exit(1);
}
console.log('Verified 1,554 permanent/category assets plus all 1,531 Temporary-References-1/2 source paths; 3,085 total paths, permanent runtime URLs, pinned commits, blob provenance, local feature artwork and dynamic Reference Vault filters.');
