import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const errors = [];
const fail = (message) => errors.push(message);

const expected = [
  { name: 'Reference', path: 'reference-sources/Reference', total: 519, totalFiles: 520, url: 'https://github.com/ravaunrichards/Reference.git' },
  { name: 'Temporary-Reference', path: 'reference-sources/Temporary-Reference', total: 1150, totalFiles: 1150, url: 'https://github.com/ravaunrichards/Temporary-Reference.git' },
];

function countSourceFiles(directory) {
  if (!existsSync(directory)) return 0;
  let count = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === '.git') continue;
    const entryPath = resolve(directory, entry.name);
    if (entry.isDirectory()) count += countSourceFiles(entryPath);
    else if (entry.isFile()) count += 1;
  }
  return count;
}

const gitmodules = read('../.gitmodules');
const manifest = JSON.parse(read('../public/reference-manifest.json'));
const app = read('../src/App.tsx');

for (const source of expected) {
  const block = gitmodules.split('[submodule ').find((section) => section.includes('"' + source.name + '"'));
  if (!block || !block.includes('path = ' + source.path) || !block.includes('url = ' + source.url)) {
    fail(source.name + ' submodule path or URL is missing from .gitmodules.');
  }

  const indexed = manifest.assets.filter((asset) => asset.source === source.name);
  if (indexed.length !== source.total) fail(source.name + ' source count does not match the reference manifest.');

  const treeEntry = execFileSync('git', ['ls-tree', 'HEAD', source.path], { cwd: root, encoding: 'utf8' }).trim();
  if (!treeEntry.startsWith('160000 commit ')) fail(source.name + ' is not present as a pinned Git submodule entry.');

  const checkedOutFiles = countSourceFiles(resolve(root, source.path));
  if (checkedOutFiles !== source.totalFiles) {
    fail(source.name + ' source folder contains ' + checkedOutFiles + ' files; expected ' + source.totalFiles +
      '. Run "npm run references:init" to populate the original reference files.');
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

console.log('Verified both populated reference submodules, all 1,669 indexed assets, ' +
  folderPaths.size + ' original folder paths, and recursive Reference Vault navigation.');
