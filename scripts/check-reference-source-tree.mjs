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

const expected = [
  { name: 'Reference', path: join(libraryPath, 'Reference'), total: 519, totalFiles: 520, url: 'https://github.com/ravaunrichards/Reference.git' },
  { name: 'Temporary-Reference', path: join(libraryPath, 'Temporary-Reference'), total: 1035, totalFiles: 1035, url: 'https://github.com/ravaunrichards/Temporary-Reference.git' },
];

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

for (const source of expected) {
  const block = nestedModules.split('[submodule ').find((section) => section.includes('"' + source.name + '"'));
  if (!block || !block.includes('path = ' + source.name) || !block.includes('url = ' + source.url)) {
    fail(source.name + ' nested submodule path or URL is missing from Tikora References/.gitmodules.');
  }
  const indexed = manifest.assets.filter((asset) => asset.source === source.name);
  if (indexed.length !== source.total) fail(source.name + ' source count does not match the reference manifest.');
  const treeEntry = execFileSync('git', ['-C', libraryRoot, 'ls-tree', 'HEAD', source.name], { cwd: root, encoding: 'utf8' }).trim();
  if (!treeEntry.startsWith('160000 commit ')) fail(source.name + ' is not pinned inside Tikora References.');
  const sourceDirectory = resolve(root, source.path);
  const sourceFiles = listSourceFiles(sourceDirectory);
  if (sourceFiles.length !== source.totalFiles) {
    fail(source.name + ' source folder contains ' + sourceFiles.length + ' files; expected ' + source.totalFiles +
      '. Run "npm run references:init" to populate the complete source tree.');
  }
  const sourceFileSet = new Set(sourceFiles);
  for (const asset of indexed) {
    if (!sourceFileSet.has(asset.path)) fail(source.name + ' manifest entry is missing from the checked-out source tree: ' + asset.path);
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
if (folderPaths.size < 10) fail('Reference manifest no longer contains the expected nested temporary source folders.');
if (errors.length) {
  console.error('Reference source tree check failed:');
  for (const error of errors) console.error(' - ' + error);
  process.exit(1);
}
console.log('Verified the central Tikora References submodule, both nested source repositories, all 1,554 indexed assets, ' +
  folderPaths.size + ' original folder paths, and recursive Reference Vault navigation.');
