import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { discoverChecks, summarizeResults, trimOutput } from './diagnostics-core.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const checks = discoverChecks(packageJson);
const startedAt = new Date();
const results = [];

console.log(`Tikora diagnostics: running ${checks.length} repository checks\n`);
for (const check of checks) {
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
