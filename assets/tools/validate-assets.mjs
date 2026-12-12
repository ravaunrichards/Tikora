import { readFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const catalogPath = resolve(root, "catalog.json");
const fail = message => { throw new Error(`[asset validation] ${message}`); };

const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
if (catalog.version !== 1 || !Array.isArray(catalog.assets)) fail("catalog must use version 1 and contain an assets array");

const ids = new Set();
const paths = new Set();
for (const [index, asset] of catalog.assets.entries()) {
  const label = `assets[${index}]`;
  for (const field of ["id", "path", "type", "category", "status", "description", "provenance", "license"]) {
    if (typeof asset[field] !== "string" || !asset[field].trim()) fail(`${label}.${field} must be a non-empty string`);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(asset.id)) fail(`${label}.id has an invalid format`);
  if (ids.has(asset.id)) fail(`duplicate asset id: ${asset.id}`);
  ids.add(asset.id);
  if (paths.has(asset.path)) fail(`duplicate asset path: ${asset.path}`);
  paths.add(asset.path);
  if (!Array.isArray(asset.tags) || asset.tags.some(tag => typeof tag !== "string" || !tag.trim())) fail(`${label}.tags must be an array of non-empty strings`);
  if (!new Set(["draft", "review", "approved", "deprecated"]).has(asset.status)) fail(`${label}.status is unsupported`);
  if (!new Set(["branding", "icons", "images", "avatars", "animations", "arts", "badges", "effects", "filters", "fonts", "sounds", "stickers", "video-templates"]).has(asset.category)) fail(`${label}.category is unsupported`);

  if (isAbsolute(asset.path) || asset.path.split(/[\\/]/).includes("..")) fail(`${label}.path must remain inside the asset directory`);
  const absolutePath = resolve(root, asset.path);
  const rel = relative(root, absolutePath);
  if (rel === ".." || rel.startsWith(`..${sep}`)) fail(`${label}.path escapes the asset directory`);
  let info;
  try { info = await stat(absolutePath); } catch { fail(`${label}.path does not exist: ${asset.path}`); }
  if (!info.isFile()) fail(`${label}.path is not a file: ${asset.path}`);
  if (asset.status === "approved" && asset.provenance.toLowerCase().includes("unknown")) fail(`${label} cannot be approved with unknown provenance`);
}

console.log(`Validated ${catalog.assets.length} TIKORA asset catalog entries.`);
