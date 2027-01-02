import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
const root=process.cwd(),read=file=>fs.readFileSync(path.join(root,file),'utf8'),errors=[]
const registry=read('src/modules/registry.ts'),app=read('src/App.tsx')
if(/,\s*,/.test(app))errors.push('Malformed consecutive comma in grouped feature imports')
const modules=[...registry.matchAll(/\{\s*id:\s*"([^"]+)"([\s\S]*?)\n  \}/g)].map(([,id,block])=>{
 const arr=name=>{const m=block.match(new RegExp(name+':\\s*\\[([^\\]]*)\\]'));return m?[...m[1].matchAll(/"([^"]+)"/g)].map(x=>x[1]):[]}
 return {id,screens:arr('screens'),dependencies:arr('dependencies'),legacy:arr('legacyImplementationFiles'),owned:arr('ownedImplementationFiles'),support:arr('ownedSupportFiles'),status:block.match(/implementationStatus:\s*"([^"]+)"/)?.[1]}
})
const ids=new Set(modules.map(m=>m.id)),screens=modules.flatMap(m=>m.screens)
if(modules.length!==14)errors.push('Expected 14 registered feature boundaries')
if(screens.length!==66||new Set(screens).size!==screens.length)errors.push('All 66 screens must have exactly one feature owner')
for(const m of modules){
 const entry='src/modules/'+m.id+'/index.ts';if(!fs.existsSync(path.join(root,entry)))errors.push(m.id+': missing public entrypoint')
 for(const d of m.dependencies)if(!ids.has(d))errors.push(m.id+': unknown dependency '+d)
 for(const file of m.support)if(!fs.existsSync(path.join(root,file)))errors.push(m.id+': missing feature-owned support module '+file)
 for(const file of m.owned){if(!fs.existsSync(path.join(root,file)))errors.push(m.id+': missing feature-owned implementation '+file);else{const component=path.basename(file).replace(/\.tsx?$/,'');if(!read(file).includes('export default function '+component+'('))errors.push(m.id+': owned component must use a default export: '+file)}}
 if(!['compatibility-facade','external-submodule'].includes(m.status))errors.push(m.id+': invalid implementation status')
 const facade=read(entry);if(/,\s*,/.test(facade))errors.push(m.id+': malformed consecutive comma in exports');for(const file of m.legacy){if(!fs.existsSync(path.join(root,file)))errors.push(m.id+': missing inventoried source '+file);const base=path.basename(file).replace(/\.(tsx?|jsx?)$/,'');if(!facade.includes('../../'+base))errors.push(m.id+': facade does not re-export '+file);const direct=new RegExp("from\\s+['\"]\\./"+base+"['\"]");if(direct.test(app))errors.push('App.tsx bypasses module facade for '+file)}
}
const visited=new Set(),active=new Set(),byId=new Map(modules.map(m=>[m.id,m]))
function visit(id){if(active.has(id)){errors.push('Feature dependency cycle at '+id);return}if(visited.has(id))return;active.add(id);for(const d of byId.get(id)?.dependencies||[])visit(d);active.delete(id);visited.add(id)}
for(const m of modules)visit(m.id)
if(app.includes('function Avatar('))errors.push('Avatar implementation must live in the identity feature module')
if(!read('src/modules/identity/index.ts').includes("export { default as Avatar } from './Avatar'"))errors.push('Identity public API must export its feature-owned Avatar component')
if(!read('src/modules/messaging/index.ts').includes("export { getMessageMediaType } from './media'"))errors.push('Messaging must export its feature-owned MIME resolver')
if(!read('src/modules/media/index.ts').includes("export { resolveTikoraEffectFilter } from './effects'"))errors.push('Media must export its feature-owned effect filter resolver')
if(!read('src/modules/media/index.ts').includes("export { uploadTikoraDataUrl, getTikoraSignedMediaUrl, resolveTikoraMediaExtension } from './storage'"))errors.push('Media must export its authenticated upload and signed URL storage adapters')
if(!read('src/modules/creator/index.ts').includes("export { creatorEffects, stickerCategories, creatorStickers } from './catalogue'"))errors.push('Creator must export effects and sticker catalogues through its public API')
for(const featureExport of ["export { arrangementFromDatabase, liveModeFromDatabase, audienceFromDatabase, videoQualityFromDatabase, layoutFromDatabase } from './database-mappers'","export { defaultGuestLayoutSettings, mergeGuestLayoutSettings, guestSeatCapacityForLayout } from './guest-layout-settings'","export type { RoomLayout, LiveVideoQuality, CoHostArrangement, GuestLayoutSettings } from './types'"])if(!read('src/modules/live/index.ts').includes(featureExport))errors.push('LIVE module public API is missing its domain contract: '+featureExport)
for(const [entry,component] of [['src/modules/creator/index.ts',"export { default as TikTokStyleCreateMark } from './components/TikTokStyleCreateMark'"],['src/modules/platform/index.ts',"export { default as Brand } from './components/Brand'"],['src/modules/platform/index.ts',"export { default as PageHeading } from './components/PageHeading'"]])if(!read(entry).includes(component))errors.push('Feature public API is missing an owned component export: '+component)
if(!app.includes("from './modules/registry'" )||!app.includes('type Screen = ScreenId')||!app.includes('registeredFeatureScreens'))errors.push('App shell must derive screens from the central feature registry')
if(!app.includes("from './modules/external-workspaces'"))errors.push('App shell must use the external workspace adapter boundary')
for(const loader of ['loadMarketplace','loadMixWaveFeature','loadMixWaveChat','loadTikoraStudio','loadLenseWave','loadPixelWave'])if(!read('src/modules/external-workspaces/index.ts').includes('export const '+loader))errors.push('Missing external loader '+loader)
if(errors.length){console.error('TIKORA modular architecture check failed');for(const e of errors)console.error(' - '+e);process.exitCode=1}else console.log('TIKORA modular architecture check passed: 14 modules, 66 uniquely owned screens, '+modules.reduce((n,m)=>n+m.legacy.length,0)+' compatibility sources tracked.')
