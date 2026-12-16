import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join, relative, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const errors = [];
const fail = (message) => errors.push(message);
const libraryPath = 'Tikora References';
const libraryRoot = resolve(root, libraryPath);

function listSourceFiles(directory) {
  if (!existsSync(directory)) return [];
  const pending = [directory];
  const files = [];
  while (pending.length) {
    const current = pending.pop();
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.name === '.git') continue;
      const entryPath = resolve(current, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile()) files.push(relative(directory, entryPath).split(sep).join('/'));
    }
  }
  return files;
}

const gitmodules = read('../.gitmodules');
const manifest = JSON.parse(read('../public/reference-manifest.json'));
const app = read('../src/App.tsx');
if (!gitmodules.includes('[submodule "Tikora References"]') ||
    !gitmodules.includes('path = Tikora References') ||
    !gitmodules.includes('url = https://github.com/ravaunrichards/Tikora-References.git')) {
  fail('The central Tikora References submodule is missing or misconfigured.');
}
const libraryTree = execFileSync('git', ['ls-tree', 'HEAD', libraryPath], { cwd: root, encoding: 'utf8' }).trim();
if (!libraryTree.startsWith('160000 commit ')) fail('Tikora References is not pinned as a Git submodule.');
const nestedModulesPath = join(libraryRoot, '.gitmodules');
const nestedModules = existsSync(nestedModulesPath) ? readFileSync(nestedModulesPath, 'utf8') : '';
if (!nestedModules.includes('[submodule "Reference"]') ||
    !nestedModules.includes('path = Reference') ||
    !nestedModules.includes('url = https://github.com/ravaunrichards/Reference.git')) {
  fail('The permanent Reference source pin is missing from Tikora References/.gitmodules.');
}
if (nestedModules.includes('Temporary-Reference')) {
  fail('A temporary repository must not remain as a nested submodule.');
}

const referenceAssets = manifest.assets.filter((asset) => asset.source === 'Reference');
if (referenceAssets.length !== 519) fail('Permanent Reference source count does not match the manifest.');
const referenceTree = execFileSync('git', ['-C', libraryRoot, 'ls-tree', 'HEAD', 'Reference'], { cwd: root, encoding: 'utf8' }).trim();
if (!referenceTree.startsWith('160000 commit ')) fail('The permanent Reference source is not pinned inside Tikora References.');
const referenceDirectory = resolve(root, libraryPath, 'Reference');
const referenceFiles = listSourceFiles(referenceDirectory);
if (referenceFiles.length !== 520) {
  fail('Permanent Reference source folder contains ' + referenceFiles.length + ' files; expected 520.');
}
const referenceFileSet = new Set(referenceFiles);
for (const asset of referenceAssets) {
  if (!referenceFileSet.has(asset.path)) fail('Permanent Reference manifest entry is missing from its pinned source tree: ' + asset.path);
}

const migratedAssets = manifest.assets.filter((asset) => asset.originalSource === 'Temporary-Reference');
if (migratedAssets.length !== 1035) fail('Migrated asset count does not match the permanent reference manifest.');
const permanentSources = new Set(manifest.generatedFrom ?? []);
for (const asset of migratedAssets) {
  if (asset.source === 'Temporary-Reference' ||
      !permanentSources.has('ravaunrichards/' + asset.source) ||
      asset.permanentRepository !== asset.source ||
      typeof asset.permanentPath !== 'string' ||
      !asset.permanentPath ||
      asset.rawUrl.includes('Temporary-Reference') ||
      asset.htmlUrl.includes('Temporary-Reference')) {
    fail('Migrated asset has a temporary or invalid destination: ' + asset.path);
  }
}

if (!app.includes('const [referenceFolder, setReferenceFolder]') ||
    !app.includes('const referenceFolders = useMemo') ||
    !app.includes("asset.path.startsWith(referenceFolder + '/')") ||
    !app.includes('className="reference-asset-path"')) {
  fail('Reference Vault must expose nested source-folder filtering and each asset\'s original path.');
}
const folderPaths = new Set();
for (const asset of manifest.assets) {
  const parts = asset.path.split('/');
  for (let depth = 1; depth < parts.length; depth += 1) folderPaths.add(parts.slice(0, depth).join('/'));
}
if (folderPaths.size < 10) fail('Reference manifest no longer contains the expected nested source folders.');
if (errors.length) {
  console.error('Reference source tree check failed:');
  for (const error of errors) console.error(' - ' + error);
  process.exit(1);
}
console.log('Verified the permanent master submodule, pinned Reference source, 1,554 indexed assets, 1,035 permanent category URLs, ' +
  folderPaths.size + ' original folder paths, and recursive Reference Vault navigation.');
