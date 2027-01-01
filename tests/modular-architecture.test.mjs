import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
const registry=fs.readFileSync('src/modules/registry.ts','utf8'),app=fs.readFileSync('src/App.tsx','utf8'),identity=fs.readFileSync('src/modules/identity/index.ts','utf8'),messaging=fs.readFileSync('src/modules/messaging/index.ts','utf8'),media=fs.readFileSync('src/modules/media/index.ts','utf8'),live=fs.readFileSync('src/modules/live/index.ts','utf8')
test('feature ownership registry covers all existing routes exactly once',()=>{
 const modules=[...registry.matchAll(/\{\s*id:\s*"([^"]+)"([\s\S]*?)\n  \}/g)]
 const screens=modules.flatMap(([, ,block])=>{const m=block.match(/screens:\s*\[([^\]]*)\]/);return m?[...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]):[]})
 assert.equal(modules.length,14);assert.equal(screens.length,66);assert.equal(new Set(screens).size,66)
})
test('app composition root consumes public feature facades and central screen registry',()=>{
 assert.match(app,/type Screen = ScreenId/);assert.match(app,/registeredScreens: readonly Screen\[\] = registeredFeatureScreens/);assert.match(app,/from '\.\/modules\/(identity|social|creator|live|messaging|media|commerce|business|platform|safety|administration|learning)'/)
})
test('feature facade inventory and dependency graph pass the architecture gate',()=>execFileSync(process.execPath,['scripts/check-modular-architecture.mjs'],{stdio:'pipe'}))

test('identity owns the reusable Avatar implementation behind its public API',()=>{
 assert.ok(fs.existsSync('src/modules/identity/Avatar.tsx'))
 assert.match(identity,/export \{ default as Avatar \} from '\.\/Avatar'/)
 assert.match(app,/import \{ Avatar,[^}]+\} from '\.\/modules\/identity'/)
 assert.doesNotMatch(app,/function Avatar\(/)
})

test('creator and platform own their reusable visual components',()=>{
 assert.match(fs.readFileSync('src/modules/creator/components/TikTokStyleCreateMark.tsx','utf8'),/export default function TikTokStyleCreateMark\(/)
 assert.match(fs.readFileSync('src/modules/platform/components/Brand.tsx','utf8'),/export default function Brand\(/)
 assert.match(fs.readFileSync('src/modules/platform/components/PageHeading.tsx','utf8'),/export default function PageHeading\(/)
 assert.match(app,/import \\{[^}]*TikTokStyleCreateMark[^}]*\\} from '\\.\\/modules\\/creator'/)
 assert.match(app,/import \{ Brand, PageHeading,[^}]+\} from '\.\/modules\/platform'/)
})

test('pure message and media support logic is owned by its feature modules',()=>{
 assert.ok(fs.existsSync('src/modules/messaging/media.ts'))
 assert.ok(fs.existsSync('src/modules/media/effects.ts'))
 assert.match(messaging,/export \{ getMessageMediaType \} from '\.\/media'/)
 assert.match(media,/export \{ resolveTikoraEffectFilter \} from '\.\/effects'/)
 assert.doesNotMatch(app,/function getMessageMediaType\(/)
 assert.doesNotMatch(app,/function resolveTikoraEffectFilter\(/)
})

test('LIVE owns room settings, database mappers and related domain types',()=>{
 for(const file of ['types.ts','database-mappers.ts','guest-layout-settings.ts'])assert.ok(fs.existsSync('src/modules/live/'+file))
 assert.match(live,/database-mappers/)
 assert.match(live,/guest-layout-settings/)
 assert.match(live,/export type \{ RoomLayout, LiveVideoQuality, CoHostArrangement, GuestLayoutSettings \} from '\.\/types'/)
 assert.doesNotMatch(app,/function arrangementFromDatabase\(/)
 assert.doesNotMatch(app,/function mergeGuestLayoutSettings\(/)
})

test('Media storage adapters are exposed only through the Media feature API',()=>{
 assert.match(media,/export \{ uploadTikoraDataUrl, getTikoraSignedMediaUrl, resolveTikoraMediaExtension \} from '\.\/storage'/)
 assert.ok(fs.existsSync('src/modules/media/storage.ts'))
 assert.doesNotMatch(app,/async function uploadTikoraDataUrl\(/)
 assert.doesNotMatch(app,/async function getTikoraSignedMediaUrl\(/)
})
