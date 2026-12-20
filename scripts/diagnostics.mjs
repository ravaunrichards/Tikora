import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverChecks, summarizeResults, trimOutput } from './diagnostics-core.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const checks = discoverChecks(packageJson);
const startedAt = new Date();
const results = [];

function readLocalEnv() {
  const path = resolve(root, '.env.local');
  if (!existsSync(path)) return {};
  return Object.fromEntries(readFileSync(path, 'utf8').split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    return match ? [[match[1], match[2].replace(/^["']|["']$/g, '')]] : [];
  }));
}

function hasProductionSupabaseConfig() {
  const env = readLocalEnv();
  const publicKey = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? env.VITE_SUPABASE_ANON_KEY ?? '';
  return /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(env.VITE_SUPABASE_URL ?? '') &&
    Boolean(publicKey) &&
    !/placeholder|example|your[_-]|service_role|sb_secret_/i.test(publicKey) &&
    env.VITE_TIKORA_DEMO_MODE === 'false';
}

const productionConfigAvailable = hasProductionSupabaseConfig();
console.log(`Tikora diagnostics: running ${checks.length} repository checks\n`);

for (const check of checks) {
  if (check.name === 'check:production-build' && !productionConfigAvailable) {
    results.push({
      name: check.name,
      script: check.script,
      status: 'skipped',
      exitCode: null,
      durationMs: 0,
      output: 'Skipped: real production Supabase URL, public/publishable key and demo-mode=false are not configured. The dedicated CI production-bundle check runs only when these values are available.',
    });
    console.log(`SKIP ${check.name} (production Supabase configuration unavailable)`);
    continue;
  }

  const started = Date.now();
  const run = spawnSync(process.execPath, [resolve(root, check.script)], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 10 * 1024 * 1024,
    env: process.env,
  });
  const durationMs = Date.now() - started;
  const status = run.error || run.status !== 0 ? 'failed' : 'passed';
  const output = [run.stdout, run.stderr, run.error?.message].filter(Boolean).join('\n');
  results.push({
    name: check.name,
    script: check.script,
    status,
    exitCode: run.status ?? null,
    durationMs,
    output: trimOutput(output),
  });
  console.log(`${status === 'passed' ? 'PASS' : 'FAIL'} ${check.name} (${durationMs}ms)`);
  if (status === 'failed' && output) console.error(trimOutput(output, 2500));
}

const finishedAt = new Date();
const report = {
  project: 'Tikora',
  generatedAt: finishedAt.toISOString(),
  durationMs: finishedAt.getTime() - startedAt.getTime(),
  summary: summarizeResults(results),
  results,
};
const reportPath = resolve(root, 'artifacts/diagnostics/tikora-diagnostics.json');
mkdirSync(dirname(reportPath), { recursive: true });
writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');
console.log(`\nSummary: ${report.summary.passed} passed, ${report.summary.failed} failed, ${report.summary.skipped} skipped.`);
console.log(`Detailed report: ${reportPath}`);
if (report.summary.failed > 0) process.exitCode = 1;
