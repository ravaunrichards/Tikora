import { readdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const root = new URL("../../", import.meta.url).pathname;
const ignored = new Set([".git", "node_modules", "dist", "build", ".next"]);
const placeholders = [];

async function walk(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isDirectory() && ignored.has(entry.name)) continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await walk(path);
    else if (entry.isFile() && entry.name === ".gitkeep") placeholders.push(relative(root, path));
  }
}

await walk(root);
const byRoot = new Map();
for (const path of placeholders) {
  const first = path.split(sep)[0] || ".";
  byRoot.set(first, (byRoot.get(first) ?? 0) + 1);
}
console.log(`TIKORA placeholder audit: ${placeholders.length} .gitkeep files`);
for (const [directory, count] of [...byRoot].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${directory}: ${count}`);
}
if (process.argv.includes("--list")) {
  for (const path of placeholders) console.log(path);
}
if (process.argv.includes("--fail-on-placeholders") && placeholders.length) {
  process.exitCode = 1;
}
