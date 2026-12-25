import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const root = process.cwd();
const source = mkdtempSync(join(tmpdir(), 'tikora-academy-source-'));
const destination = resolve(root, 'public', 'academy');

try {
  execFileSync('git', [
    'clone', '--depth', '1', '--branch', 'main',
    'https://github.com/ravaunrichards/Tikora-Academy.git', source
  ], { stdio: 'inherit' });

  const appSource = join(source, 'app');
  const coursesSource = join(source, 'courses');
  if (!existsSync(join(appSource, 'index.html')) || !existsSync(coursesSource)) {
    throw new Error('Academy source is incomplete: app/index.html or courses directory is missing.');
  }

  rmSync(destination, { recursive: true, force: true });
  mkdirSync(destination, { recursive: true });
  for (const entry of readdirSync(appSource)) {
    cpSync(join(appSource, entry), join(destination, entry), { recursive: true, force: true });
  }

  const courseDestination = join(destination, 'courses');
  mkdirSync(courseDestination, { recursive: true });
  for (const entry of readdirSync(coursesSource)) {
    cpSync(join(coursesSource, entry), join(courseDestination, entry), { recursive: true, force: true });
  }

  const required = [
    'index.html', 'app.js', 'academy-auth.js', 'tikora-platform-bridge.js',
    'tikora-academy-config.js', 'service-worker.js'
  ];
  for (const file of required) {
    if (!existsSync(join(destination, file))) throw new Error('Academy bundle is missing ' + file);
  }
  console.log('Bundled Academy into public/academy from the canonical Academy repository.');
} finally {
  rmSync(source, { recursive: true, force: true });
}
