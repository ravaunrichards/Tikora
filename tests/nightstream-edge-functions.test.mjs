import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const access=await readFile(new URL('../supabase/functions/nightstream-access/index.ts',import.meta.url),'utf8')
const token=await readFile(new URL('../supabase/functions/nightstream-livekit-token/index.ts',import.meta.url),'utf8')
const rooms=await readFile(new URL('../supabase/functions/nightstream-room-control/index.ts',import.meta.url),'utf8')
test('Nightstream owner access inherits only the TIKORA super_admin role',()=>{
 assert.match(access,/from\('tikora_admins'\)/)
 assert.match(access,/eq\('role','super_admin'\)/)
 assert.doesNotMatch(access,/nightstream_admins|user_metadata|app_metadata/)
})
test('non-admin access requires a current provider-verified age and allowed jurisdiction',()=>{
 assert.match(access,/age\?\.status==='verified'/)
 assert.match(access,/jurisdiction_allowed===true/)
 assert.match(access,/verifiedAt<=now/)
 assert.match(access,/expiresAt>now/)
 assert.match(access,/Self-declared age is not sufficient/)
})
test('LiveKit token uses the shared TIKORA provider configuration',()=>{
 assert.match(token,/getLiveKitProviderConfig/)
 assert.match(token,/roomJoin:true,room:room\.room_key/)
 assert.match(token,/ttl:'10m'/)
 assert.match(token,/product:'nightstream'/)
 assert.doesNotMatch(token,/Deno\.env\.get\('LIVEKIT_API_SECRET'\)/)
})
test('room control uses the shared LiveKit room service and service-authoritative lifecycle',()=>{
 assert.match(rooms,/createLiveKitRoomService/)
 assert.match(rooms,/listParticipants\(room\.room_key\)/)
 assert.match(rooms,/hostConnected/)
 assert.match(rooms,/LiveKit room termination failed; database state was not changed/)
})
test('guest publishing requires explicit consent and server approval',()=>{
 assert.match(rooms,/consentAccepted!==true/)
 assert.match(rooms,/consent_confirmed_at/)
 assert.match(rooms,/can_publish/)
 assert.match(token,/member\.role==='guest'/)
})
test('host cannot leave an active room without ending it',()=>{
 assert.match(rooms,/The host must end the broadcast rather than leave an active room/)
})
test('owner administrator bypasses age-assurance service failures for platform access',()=>{
 const adminCheck=token.indexOf("const isAdmin=Boolean(owner)")
 const ageLookup=token.indexOf("from('nightstream_age_assurance')")
 assert.ok(adminCheck>=0&&ageLookup>adminCheck)
 const roomAdmin=rooms.indexOf("const isAdmin=Boolean(owner)")
 const roomAge=rooms.indexOf("from('nightstream_age_assurance')")
 assert.ok(roomAdmin>=0&&roomAge>roomAdmin)
})
test('LiveKit and room-control independently reject future-dated age verification',()=>{
 assert.match(token,/Date\.parse\(age\.verified_at!\)<=Date\.now\(\)/)
 assert.match(rooms,/Date\.parse\(age\.verified_at!\)<=Date\.now\(\)/)
 assert.match(rooms,/Date\.parse\(guestAge\.verified_at!\)<=Date\.now\(\)/)
})

test('viewer and guest token issuance rechecks host presence to reject stale live rooms',()=>{assert.match(token,/The host is no longer connected to this broadcast/);assert.match(rooms,/if\(!isAdmin&&!isHost\)/);assert.match(rooms,/The host is no longer connected to this broadcast/)})

test('new guest requests and approvals reset old consent until the guest explicitly accepts again',()=>{assert.match(rooms,/state:'requested',can_publish:false,consent_confirmed_at:null/);assert.match(rooms,/state:'approved',can_publish:body\.role==='guest'&&body\.canPublish===true,consent_confirmed_at:null/);assert.match(rooms,/body\.consentAccepted!==true/)})

test('guest approval, consent and connection are rejected after a room ends',()=>{assert.match(rooms,/if\(room\.status!=='live'\)return json\(\{error:'Nightstream room is not live'\},409\)/);assert.match(rooms,/if\(room\.status!=='live'\)return json\(\{error:'Nightstream room is not live'\},409\)/)})

test('guest approval validates the participant UUID and confirms a pending request was updated',()=>{assert.match(rooms,/Valid participant ID and approved role are required/);assert.match(rooms,/select\('user_id'\)\.maybeSingle\(\)/);assert.match(rooms,/Pending participant request was not found/)})
