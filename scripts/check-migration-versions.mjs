import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const migrationDirectory = fileURLToPath(new URL('../supabase/migrations/', import.meta.url));
const files = readdirSync(migrationDirectory)
  .filter((file) => file.endsWith('.sql'))
  .sort();

if (files.length === 0) {
  console.error('No Supabase migration files were found.');
  process.exit(1);
}

const versions = [];
let invalidName = false;
for (const file of files) {
  const match = /^(\d{3})_[a-z0-9_-]+\.sql$/i.exec(file);
  if (!match) {
    console.error('Invalid migration filename: ' + file + ' (expected NNN_name.sql)');
    invalidName = true;
    continue;
  }
  versions.push({ version: Number(match[1]), file });
}
if (invalidName) process.exit(1);

const seen = new Map();
let hasErrors = false;
for (const item of versions) {
  const previous = seen.get(item.version);
  if (previous) {
    console.error(
      'Duplicate Supabase migration version ' +
      String(item.version).padStart(3, '0') + ': ' + previous + ' and ' + item.file,
    );
    hasErrors = true;
  } else {
    seen.set(item.version, item.file);
  }
}

for (let index = 0; index < versions.length; index += 1) {
  const expected = index + 1;
  if (versions[index].version !== expected) {
    console.error(
      'Migration sequence gap: expected ' + String(expected).padStart(3, '0') +
      ' but found ' + versions[index].file,
    );
    hasErrors = true;
  }
}

if (hasErrors) process.exit(1);
console.log(
  'Verified ' + versions.length + ' unique, sequential Supabase migrations (001–' +
  String(versions.length).padStart(3, '0') + ').',
);
