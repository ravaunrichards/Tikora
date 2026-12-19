import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverChecks, summarizeResults, trimOutput } from '../scripts/diagnostics-core.mjs';

test('discovers only valid check scripts and sorts them by name', () => {
  const checks = discoverChecks({
    scripts: {
      'check:zeta': 'node scripts/check-zeta.mjs',
      'check:alpha': 'node scripts/check-alpha.mjs',
      'check:external': 'npm run another-command',
      build: 'vite build',
      'check:bad-path': 'node scripts/not-a-check.mjs',
    },
  });
  assert.deepEqual(checks, [
    { name: 'check:alpha', script: 'scripts/check-alpha.mjs' },
    { name: 'check:zeta', script: 'scripts/check-zeta.mjs' },
  ]);
});

test('summarizes pass and failure counts without hiding failures', () => {
  assert.deepEqual(summarizeResults([
    { status: 'passed' },
    { status: 'failed' },
    { status: 'passed' },
  ]), { total: 3, passed: 2, failed: 1, skipped: 0, status: 'failed' });
});

test('reports a passing status when no checks fail', () => {
  assert.deepEqual(summarizeResults([{ status: 'passed' }, { status: 'skipped' }]), {
    total: 2, passed: 1, failed: 0, skipped: 1, status: 'passed',
  });
});

test('trims oversized diagnostic output while preserving the tail', () => {
  const output = trimOutput('0123456789', 4);
  assert.match(output, /truncated/);
  assert.ok(output.endsWith('6789'));
});
