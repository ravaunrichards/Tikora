import { readdir } from "node:fs/promises";

const directory = new URL("../../database/migrations/", import.meta.url).pathname;
const entries = (await readdir(directory)).filter(name => name.endsWith(".sql")).sort();
const pattern = /^[0-9]{12}_[a-z0-9_]+[.]sql$/;
const invalid = entries.filter(name => !pattern.test(name));
const duplicateStamps = entries.filter((name, index) => index > 0 && name.slice(0, 12) === entries[index - 1].slice(0, 12));
if (invalid.length || duplicateStamps.length) {
  console.error("Migration naming/order validation failed.");
  for (const name of invalid) console.error(`Invalid migration filename: ${name}`);
  for (const name of duplicateStamps) console.error(`Duplicate migration timestamp: ${name}`);
  process.exit(1);
}
for (const name of entries) console.log(name);
console.log(`Validated ${entries.length} ordered SQL migrations.`);
