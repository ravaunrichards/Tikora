import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const registry=fs.readFileSync('src/modules/registry.ts','utf8'),app=fs.readFileSync('src/App.tsx','utf8')
test('feature ownership registry covers all existing routes exactly once',()=>{
 const modules=[...registry.matchAll(/\{\s*id:\s*"([^"]+)"([\s\S]*?)\n  \}/g)]
 const screens=modules.flatMap(([, ,block])=>{const m=block.match(/screens:\s*\[([^\]]*)\]/);return m?[...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]):[]})
 assert.equal(modules.length,14);assert.equal(screens.length,66);assert.equal(new Set(screens).size,66)
})
test('app composition root consumes public feature facades and central screen registry',()=>{
 assert.match(app,/type Screen = ScreenId/);assert.match(app,/registeredScreens: readonly Screen\[\] = registeredFeatureScreens/);assert.match(app,/from '\.\/modules\/(identity|social|creator|live|messaging|media|commerce|business|platform|safety|administration|learning)'/)
})
test('feature facade inventory and dependency graph pass the architecture gate',()=>execFileSync(process.execPath,['scripts/check-modular-architecture.mjs'],{stdio:'pipe'}))
