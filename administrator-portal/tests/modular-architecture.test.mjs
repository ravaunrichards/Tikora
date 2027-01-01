import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const registry=fs.readFileSync('src/modules/registry.ts','utf8')
const portal=fs.readFileSync('src/UnifiedAdminPortal.tsx','utf8')
const app=fs.readFileSync('src/App.tsx','utf8')
test('administrator feature ownership registry defines all five portal modules',()=>{
 const ids=[...registry.matchAll(/id: '([^']+)'/g)].map(match=>match[1])
 assert.deepEqual(ids,['finance','identity','operations','safety','shell'])
})
test('administrator workspace imports domain capabilities through public facades',()=>{
 for(const name of ['RechargeHistoryAdmin','FinancialControlCenter','FinancialInterestLeads','PayHarborOperations'])assert.ok(portal.includes(name))
 for(const path of ['./modules/finance','./modules/identity','./modules/operations','./modules/safety'])assert.ok(portal.includes(path))
 assert.ok(app.includes("from './modules/shell'"))
})
test('administrator module dependency and import boundaries pass the architecture gate',()=>execFileSync(process.execPath,['scripts/check-modular-architecture.mjs'],{stdio:'pipe'}))
