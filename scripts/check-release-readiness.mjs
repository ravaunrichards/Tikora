import { spawnSync } from 'node:child_process'
import process from 'node:process'

const result = spawnSync(process.execPath, ['scripts/check-real-functionality-standard.mjs', '--release-gate'], {
  stdio: 'inherit',
})
process.exitCode = result.status ?? 1
