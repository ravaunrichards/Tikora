import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const root = process.cwd()
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const errors = []
const registry = read('src/modules/registry.ts')
const portal = read('src/UnifiedAdminPortal.tsx')
const app = read('src/App.tsx')
const modules = [...registry.matchAll(/\{ id: '([^']+)'([\s\S]*?)\}/g)].map(([, id, block]) => ({
  id,
  dependencies: [...(block.match(/dependencies: \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]),
  components: [...(block.match(/publicComponents: \[([^\]]*)\]/)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((match) => match[1]),
}))
if (modules.length !== 5) errors.push('Expected five administrator feature modules')
const ids = new Set(modules.map((module) => module.id))
if (ids.size !== modules.length) errors.push('Administrator module IDs must be unique')
for (const module of modules) {
  const entry = `src/modules/${module.id}/index.ts`
  if (!fs.existsSync(path.join(root, entry))) errors.push(`${module.id}: missing public module entrypoint`)
  for (const dependency of module.dependencies) if (!ids.has(dependency)) errors.push(`${module.id}: unknown module dependency ${dependency}`)
  const facade = read(entry)
  for (const component of module.components) if (!facade.includes(component)) errors.push(`${module.id}: public component ${component} is missing from its facade`)
}
for (const oldImport of ["from './RechargeHistoryAdmin'","from './FinancialControlCenter'","from './FinancialInterestLeads'","from './PayHarborOperations'","from './HybridArchitectureCenter'","from './TrustSafetyCentre'","from '../../src/ProfileViewsCenter'"]) {
  if (portal.includes(oldImport)) errors.push(`UnifiedAdminPortal bypasses a feature boundary: ${oldImport}`)
}
if (!portal.includes("from './modules/finance'") || !portal.includes("from './modules/safety'") || !portal.includes("from './modules/operations'") || !portal.includes("from './modules/identity'")) errors.push('Administrator composition root must import through its feature facades')
if (!app.includes("from './modules/shell'")) errors.push('Administrator App must import through the shell module boundary')
if (errors.length) { console.error('Administrator modular architecture check failed:'); for (const error of errors) console.error(' - ' + error); process.exitCode = 1 }
else console.log('Administrator modular architecture check passed: ' + modules.length + ' feature modules and ' + modules.reduce((sum,module)=>sum+module.components.length,0) + ' public component exports.')
