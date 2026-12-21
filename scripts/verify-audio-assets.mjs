#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js'
import { createHash } from 'node:crypto'
import { execFile as execFileCb } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
const execFile=promisify(execFileCb), BUCKET='tikora-audio'
const REQUIRED=['file_exists','file_readable','format','duration','sample_rate','channels','playback_decode','sha256','metadata','licence','storage_accessibility','intended_integration']
const EVENT_CALLSITES={ringtones:['src/CallCenter.tsx',"playPreferredAudio(incoming.call_type === 'video' ? 'video_call_ringtones' : 'ringtones')"],video_call_ringtones:['src/CallCenter.tsx',"'video_call_ringtones'"],notifications:['src/App.tsx',"playPreferredAudio('notifications')"],messages:['src/InboxTools.tsx',"playPreferredAudio('messages')"],voice_reactions:['src/App.tsx',"playPreferredAudio('voice_reactions')"],virtual_gifts:['src/App.tsx',"playPreferredAudio('virtual_gifts')"],interface_feedback:['src/App.tsx',"playPreferredAudio('interface_feedback')"]}
const LIBRARY_ONLY=new Set(['laughter_applause','animals_wildlife','vehicles_engines','instruments','environment_weather','footsteps_movement','household','celebrations','cultural_traditional','jamaican_caribbean'])
const MIME_FORMATS={'audio/mpeg':['mp3','mp2'],'audio/mp3':['mp3','mp2'],'audio/ogg':['ogg'],'audio/wav':['wav'],'audio/x-wav':['wav'],'audio/flac':['flac'],'audio/mp4':['mov','mp4','m4a','3gp','3g2','mj2'],'audio/x-m4a':['mov','mp4','m4a'],'audio/aac':['aac']}
const digest=b=>createHash('sha256').update(b).digest('hex')
const safeError=e=>String(e?.message??e??'verification_error').replace(/https?:\/\/\S+/g,'[url]').replace(/(token|secret|authorization)\s*[:=]\s*\S+/ig,'$1=[redacted]').slice(0,240)
const check=(name,passed,observed={},errorCode=null)=>({check_name:name,passed:Boolean(passed),observed,error_code:errorCode})
async function inspectBytes(bytes,expected,dir){
 const file=path.join(dir,'asset.audio'); await writeFile(file,bytes,{flag:'wx',mode:0o600})
 const st=await stat(file), reread=await readFile(file)
 const {stdout}=await execFile('ffprobe',['-v','error','-show_entries','format=format_name,duration,size:stream=codec_type,codec_name,sample_rate,channels,duration','-of','json',file],{timeout:30000,maxBuffer:1024*1024})
 const probe=JSON.parse(stdout), stream=(probe.streams??[]).find(x=>x.codec_type==='audio'), names=String(probe.format?.format_name??'').split(',')
 const durationMs=Number(probe.format?.duration??stream?.duration??0)*1000
 const formatOk=(MIME_FORMATS[expected.mime_type]??[]).some(x=>names.includes(x))
 const tolerance=Math.max(500,Number(expected.duration_ms)*0.02)
 const durationOk=Number.isFinite(durationMs)&&Math.abs(durationMs-Number(expected.duration_ms))<=tolerance
 const rateOk=Number(stream?.sample_rate)===Number(expected.sample_rate_hz), channelsOk=Number(stream?.channels)===Number(expected.channels)
 let decodeOk=false; try{await execFile('ffmpeg',['-nostdin','-v','error','-xerror','-i',file,'-map','0:a:0','-f','null','-'],{timeout:120000,maxBuffer:1024*1024});decodeOk=true}catch{}
 const actual=digest(reread)
 return {file,checks:[
  check('file_exists',st.isFile()&&st.size>0,{exists:st.isFile(),size:st.size}),
  check('file_readable',reread.length===st.size&&reread.length>0&&reread.length===Number(expected.file_size_bytes),{bytesRead:reread.length,expectedBytes:Number(expected.file_size_bytes)}),
  check('format',formatOk,{mime:expected.mime_type,container:names,codec:stream?.codec_name??null},formatOk?null:'format_mismatch'),
  check('duration',durationOk,{expectedMs:Number(expected.duration_ms),actualMs:Math.round(durationMs),toleranceMs:Math.round(tolerance)},durationOk?null:'duration_mismatch'),
  check('sample_rate',rateOk,{expectedHz:Number(expected.sample_rate_hz),actualHz:Number(stream?.sample_rate??0)},rateOk?null:'sample_rate_mismatch'),
  check('channels',channelsOk,{expected:Number(expected.channels),actual:Number(stream?.channels??0)},channelsOk?null:'channel_count_mismatch'),
  check('playback_decode',decodeOk,{method:'FFmpeg full decode to null output; not hardware/browser playback',decoded:decodeOk},decodeOk?null:'decode_failed'),
  check('sha256',actual===expected.sha256,{expected:expected.sha256,actual},actual===expected.sha256?null:'sha256_mismatch')
 ]}
}
async function integrationChecks(categories,root=process.cwd()){
 const helper=await readFile(path.join(root,'src/lib/audio-assets.ts'),'utf8'), library=await readFile(path.join(root,'src/AudioLibrary.tsx'),'utf8')
 const libraryOk=helper.includes('export async function listVerifiedAudioAssets')&&library.includes('createAudioPreviewUrl')
 const out=[check('intended_integration',libraryOk,{target:'authenticated AudioLibrary catalogue and signed preview'},libraryOk?null:'audio_library_adapter_missing')]
 const targets=[]
 for(const category of categories){
  if(EVENT_CALLSITES[category]){
   const [file,needle]=EVENT_CALLSITES[category],source=await readFile(path.join(root,file),'utf8').catch(()=> '')
   targets.push({category,target:file,passed:source.includes(needle),expectedCallsite:needle})
  }else{
   targets.push({category,target:LIBRARY_ONLY.has(category)?'catalogue-only; no event-specific callsite declared':'unmapped category',reason:LIBRARY_ONLY.has(category)?'no_event_integration_declared':'integration_target_missing',passed:false})
  }
 }
 const eventPassed=targets.length>0&&targets.every(x=>x.passed)
 out.push(check('production_event_integration',eventPassed,{targets},eventPassed?null:'one_or_more_production_event_callsites_missing'))
 return out
}
async function selfTest(){
 const dir=await mkdtemp(path.join(os.tmpdir(),'tikora-audio-selftest-'))
 try{
  const file=path.join(dir,'fixture.wav')
  await execFile('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','sine=frequency=440:duration=1','-ar','44100','-ac','2','-c:a','pcm_s16le','-y',file],{timeout:30000})
  const bytes=await readFile(file), expected={mime_type:'audio/wav',file_size_bytes:bytes.length,duration_ms:1000,sample_rate_hz:44100,channels:2,sha256:digest(bytes)}
  const result=await inspectBytes(bytes,expected,dir), failed=result.checks.filter(x=>!x.passed)
  if(failed.length)throw new Error('Self-test failed: '+failed.map(x=>x.check_name).join(', '))
  const corrupt=Buffer.from(bytes);corrupt[44]^=0xff;if(digest(corrupt)===expected.sha256)throw new Error('Corruption checksum guard failed')
  console.log(JSON.stringify({mode:'ci_self_test',status:'passed',fixture:'generated 1-second PCM WAV',checks:result.checks.map(x=>({name:x.check_name,status:x.passed?'passed':'failed'})),corruptionGuard:'passed',note:'Synthetic fixture only; no production assets were inspected.'},null,2))
 }finally{await rm(dir,{recursive:true,force:true})}
}
async function live(){
 const url=process.env.SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY
 if(!url||!key)throw new Error('Live verification requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
 const root=process.env.TIKORA_REPO_ROOT??process.cwd(), db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}})
 const {data:versions,error}=await db.from('audio_asset_versions').select('*').not('acquired_at','is',null).order('created_at',{ascending:true});if(error)throw error
 const {data:run,error:runErr}=await db.from('audio_asset_verification_runs').insert({trigger_source:process.env.GITHUB_EVENT_NAME==='schedule'?'scheduled':'manual',status:'running',assets_examined:versions.length,report:{}}).select('id').single();if(runErr)throw runErr
 const results=[]
 for(const v of versions){
  const dir=await mkdtemp(path.join(os.tmpdir(),'tikora-audio-verify-'));let asset=null,checks=[],downloadError=null
  try{
   const [ar,lr,cr,ir,tr]=await Promise.all([
    db.from('audio_assets').select('id,title,original_filename,source_name,source_page_url,download_page_url,mime_type,file_size_bytes,duration_ms,sample_rate_hz,channels,sha256,categories,current_version_id,licence_name,licence_url,commercial_use_allowed,redistribution_allowed,attribution_required,is_active,verification_status').eq('id',v.asset_id).maybeSingle(),
    db.from('audio_asset_licences').select('id,licence_name,licence_url,commercial_use_allowed,redistribution_allowed,attribution_required,attribution_text,review_status,verified_at').eq('version_id',v.id).order('created_at',{ascending:false}),
    db.from('audio_asset_category_links').select('category_id').eq('asset_id',v.asset_id),
    db.from('audio_asset_installations').select('id,platform,install_target,status').eq('version_id',v.id),
    db.from('audio_asset_attributions').select('required_credit,source_url,licence_url').eq('version_id',v.id)
   ])
   if(ar.error||lr.error||cr.error||ir.error||tr.error)throw ar.error??lr.error??cr.error??ir.error??tr.error
   asset=ar.data;const licenceRecords=lr.data??[],licence=licenceRecords.find(x=>x.review_status==='verified'&&x.verified_at&&x.commercial_use_allowed&&x.redistribution_allowed&&x.licence_url?.startsWith('https://'))??licenceRecords[0]??null,categories=(cr.data??[]).map(x=>x.category_id),inst=ir.data??[],attributions=tr.data??[]
   const metaOk=Boolean(asset?.title&&asset.original_filename&&asset.source_name&&asset.source_page_url?.startsWith('https://')&&asset.download_page_url?.startsWith('https://')&&Number(v.file_size_bytes)>0&&Number(v.duration_ms)>0&&Number(v.sample_rate_hz)>0&&Number(v.channels)>=1&&Number(v.channels)<=8&&(!asset.current_version_id||asset.current_version_id!==v.id||(asset.mime_type===v.mime_type&&Number(asset.file_size_bytes)===Number(v.file_size_bytes)&&Number(asset.duration_ms)===Number(v.duration_ms)&&Number(asset.sample_rate_hz)===Number(v.sample_rate_hz)&&Number(asset.channels)===Number(v.channels)&&asset.sha256===v.sha256))&&categories.length)
   checks.push(check('metadata',metaOk,{assetFound:Boolean(asset),categoryCount:categories.length,versionMetadataMatches:metaOk},metaOk?null:'metadata_missing_or_mismatch'))
   const licenceOk=Boolean(licenceRecords.some(x=>x.review_status==='verified'&&x.verified_at&&x.commercial_use_allowed&&x.redistribution_allowed&&x.licence_url?.startsWith('https://')&&(!x.attribution_required||Boolean(x.attribution_text||attributions.some(a=>a.required_credit&&a.source_url?.startsWith('https://')&&a.licence_url?.startsWith('https://'))))))
   checks.push(check('licence',licenceOk,{recordFound:Boolean(licence),status:licence?.review_status??'missing',commercialUse:licence?.commercial_use_allowed??false,redistribution:licence?.redistribution_allowed??false},licenceOk?null:'licence_not_approved'))
   const {data:blob,error:storageErr}=await db.storage.from(BUCKET).download(v.storage_path)
   const bytes=storageErr||!blob?null:new Uint8Array(await blob.arrayBuffer())
   if(storageErr||!blob)downloadError=safeError(storageErr??'empty storage response')
   checks.push(check('storage_accessibility',Boolean(bytes?.length),{bucket:BUCKET,downloadedBytes:bytes?.length??0},bytes?.length?null:'storage_download_failed'))
   if(bytes){try{checks.push(...(await inspectBytes(bytes,v,dir)).checks)}catch(e){for(const n of ['file_exists','file_readable','format','duration','sample_rate','channels','playback_decode','sha256'])checks.push(check(n,false,{},'file_inspection_failed'));downloadError=safeError(e)}}
   else for(const n of ['file_exists','file_readable','format','duration','sample_rate','channels','playback_decode','sha256'])checks.push(check(n,false,{},'storage_download_failed'))
   checks.push(...await integrationChecks(categories,root))
   const passed=REQUIRED.every(n=>checks.find(c=>c.check_name===n)?.passed===true)
   const {error:saveErr}=await db.from('audio_asset_verification_checks').insert(checks.map(c=>({run_id:run.id,version_id:v.id,...c})));if(saveErr)throw saveErr
   let lifecycle=v.acquired_at?'acquired':'discovered'
   if(licenceOk){const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:'licence_approved',p_run_id:null});if(error)throw error;lifecycle='licence_approved';if(v.acquired_at){const {error:acquiredError}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:'acquired',p_run_id:null});if(acquiredError)throw acquiredError;lifecycle='acquired'}}
   else if(licenceRecords.some(x=>x.review_status==='pending')){const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:'licence_pending',p_run_id:null});if(error)throw error;lifecycle='licence_pending'}
   else if(v.acquired_at){const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:'acquired',p_run_id:null});if(error)throw error;lifecycle='acquired'}
   if(passed){
    for(const state of ['validated','catalogued']){
     const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:state,p_run_id:run.id});if(error)throw error;lifecycle=state
    }
    const {error:verifiedError}=await db.from('audio_asset_versions').update({verification_status:'verified',verified_at:v.verified_at??new Date().toISOString()}).eq('id',v.id);if(verifiedError)throw verifiedError
    if(inst.some(x=>x.status==='installed')){
     for(const state of ['installed','playback_tested']){
      const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:state,p_run_id:run.id});if(error)throw error;lifecycle=state
     }
     const eventChecks=checks.filter(c=>c.check_name==='production_event_integration')
     if(eventChecks.length&&eventChecks.every(c=>c.passed)){const {error}=await db.rpc('advance_audio_asset_lifecycle',{p_version_id:v.id,p_state:'production_integrated',p_run_id:run.id});if(error)throw error;lifecycle='production_integrated'}
    }
   }
   if(!passed){const {error:invalidateError}=await db.from('audio_asset_versions').update({verification_status:'pending',verified_at:null}).eq('id',v.id);if(invalidateError)throw invalidateError;if(asset?.current_version_id===v.id){const {error:deactivateError}=await db.from('audio_assets').update({is_active:false,availability_status:'unavailable',verification_status:'pending',verified_at:null,updated_at:new Date().toISOString()}).eq('id',v.asset_id);if(deactivateError)throw deactivateError}}
   const {error:statusError}=await db.from('audio_asset_versions').update({lifecycle_status:lifecycle,last_verification_run_id:run.id,last_verification_at:new Date().toISOString()}).eq('id',v.id);if(statusError)throw statusError
   results.push({assetId:v.asset_id,versionId:v.id,title:asset?.title??v.original_filename,status:passed?'passed':'failed',lifecycleStatus:lifecycle,checks:checks.map(c=>({name:c.check_name,status:c.passed?'passed':'failed',observed:c.observed,errorCode:c.error_code})),error:downloadError})
  }catch(e){const allNames=[...REQUIRED,'production_event_integration'];const recorded=new Set(checks.map(c=>c.check_name));for(const name of allNames)if(!recorded.has(name))checks.push(check(name,false,{},'verification_interrupted'));await db.from('audio_asset_verification_checks').upsert(checks.map(c=>({run_id:run.id,version_id:v.id,...c})),{onConflict:'run_id,version_id,check_name'});await db.from('audio_asset_versions').update({verification_status:'pending',verified_at:null,lifecycle_status:'acquired',last_verification_run_id:run.id,last_verification_at:new Date().toISOString()}).eq('id',v.id);if(asset?.current_version_id===v.id)await db.from('audio_assets').update({is_active:false,availability_status:'unavailable',verification_status:'pending',verified_at:null,updated_at:new Date().toISOString()}).eq('id',v.asset_id);results.push({assetId:v.asset_id,versionId:v.id,title:asset?.title??v.original_filename,status:'failed',lifecycleStatus:'acquired',checks:checks.map(c=>({name:c.check_name,status:c.passed?'passed':'failed',observed:c.observed,errorCode:c.error_code})),error:safeError(e)})}
  finally{await rm(dir,{recursive:true,force:true})}
 }
 const passed=results.filter(x=>x.status==='passed').length,failed=results.length-passed,status=results.length===0?'partial':failed===0?'passed':passed===0?'failed':'partial'
 const report={runId:run.id,completedAt:new Date().toISOString(),status,assetsExamined:results.length,assetsPassed:passed,assetsFailed:failed,assets:results}
 const {error:finishErr}=await db.from('audio_asset_verification_runs').update({status,completed_at:report.completedAt,assets_passed:passed,assets_failed:failed,report}).eq('id',run.id);if(finishErr)throw finishErr
 const reportPath=process.env.TIKORA_AUDIO_REPORT_PATH;if(reportPath){await mkdir(path.dirname(reportPath),{recursive:true});await writeFile(reportPath,JSON.stringify(report,null,2),{mode:0o600})}
 console.log(JSON.stringify(report,null,2));if(failed)process.exitCode=1
}
if(process.argv.includes('--self-test'))await selfTest();else if(process.argv.includes('--live'))await live();else{console.error('Usage: node scripts/verify-audio-assets.mjs --self-test | --live');process.exitCode=2}
