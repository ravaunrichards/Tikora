"use strict";

/** Backend feature module: messaging. Owns its route handlers and application-facing operations. */
async function handleMessaging(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="messaging"){
   if(req.method==="GET"&&url.pathname==="/v1/conversations"){
    const limit=Math.min(200,Math.max(1,Number(url.searchParams.get("limit")||100)));
    result=await rest("dm_messages?select=id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at&or=(sender_id.eq."+auth.user.id+",recipient_id.eq."+auth.user.id+")&order=created_at.desc&limit="+limit,auth.authorization);
    if(result.status>=400)return send(res,result.status,parse(result.body),id);
    const messages=Array.isArray(parse(result.body))?parse(result.body):[],byPeer=new Map();
    for(const message of messages){const peer=message.sender_id===auth.user.id?message.recipient_id:message.sender_id;let item=byPeer.get(peer);if(!item){item={peer_id:peer,last_message:message,unread_count:0,updated_at:message.created_at};byPeer.set(peer,item);}if(message.recipient_id===auth.user.id&&!message.read_at)item.unread_count++;}
    const conversations=[...byPeer.values()].sort((a,b)=>String(b.updated_at).localeCompare(String(a.updated_at)));
    if(conversations.length){
     const peerIds=conversations.map(item=>item.peer_id);
     const profiles=await rest("profiles?select=id,username,display_name,avatar_url&id=in.("+peerIds.join(",")+")",auth.authorization);
     if(profiles.status<400){
      const profileRows=parse(profiles.body),profileMap=new Map((Array.isArray(profileRows)?profileRows:[]).map(profile=>[profile.id,profile]));
      for(const conversation of conversations)conversation.peer_profile=profileMap.get(conversation.peer_id)||null;
     }
    }
    return send(res,200,{conversations},id);
   }
   const conversation=url.pathname.match(/^\/v1\/conversations\/([0-9a-f-]{36})\/messages$/i);
   if(req.method==="GET"&&conversation&&uuidPattern.test(conversation[1])){
    const peer=conversation[1];if(peer===auth.user.id)return send(res,400,{error:"Cannot open a conversation with yourself"},id);
    const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit")||50)));
    const filter="or=(and(sender_id.eq."+auth.user.id+",recipient_id.eq."+peer+"),and(sender_id.eq."+peer+",recipient_id.eq."+auth.user.id+"))";
    result=await rest("dm_messages?select=id,sender_id,recipient_id,body,media_path,media_type,created_at,read_at&"+filter+"&order=created_at.desc&limit="+limit,auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="POST"&&url.pathname==="/v1/messages"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    const recipient=String(payload.recipient_id||"");const body=typeof payload.body==="string"?payload.body.trim():"";const media=typeof payload.media_path==="string"?payload.media_path.trim():null;const mediaType=typeof payload.media_type==="string"?payload.media_type.trim():null;
    const allowedMediaTypes=new Set(["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/webm","audio/mpeg","audio/mp3","audio/mp4","audio/x-m4a","audio/m4a","audio/aac","audio/x-aac","audio/wav","audio/x-wav","audio/wave","audio/ogg","audio/webm"]);
    if(!uuidPattern.test(recipient)||recipient===auth.user.id)return send(res,400,{error:"A valid recipient_id is required"},id);
    if(media&&!media.startsWith("messages/"+auth.user.id+"/"))return send(res,403,{error:"Message media must belong to the authenticated sender"},id);
    if(!body&&!media)return send(res,400,{error:"A message or media attachment is required"},id);
    if(body.length>4000||media&&media.length>1000)return send(res,400,{error:"Message content exceeds the allowed length"},id);
    if(mediaType&&(!media||!allowedMediaTypes.has(mediaType)))return send(res,400,{error:"Unsupported message media type"},id);
    result=await rest("dm_messages",auth.authorization,{method:"POST",headers:{"prefer":"return=representation"},body:JSON.stringify({sender_id:auth.user.id,recipient_id:recipient,body,media_path:media,media_type:mediaType})});
    return send(res,result.status,parse(result.body),id);
   }
   const readMatch=url.pathname.match(/^\/v1\/messages\/([0-9a-f-]{36})\/read$/i);
   if(req.method==="PATCH"&&readMatch&&uuidPattern.test(readMatch[1])){
    result=await rest("dm_messages?id=eq."+readMatch[1]+"&recipient_id=eq."+auth.user.id,auth.authorization,{method:"PATCH",headers:{"prefer":"return=representation"},body:JSON.stringify({read_at:new Date().toISOString()})});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/inbox/preferences"){
    const peer=String(url.searchParams.get("peer_id")||"");
    if(!uuidPattern.test(peer)||peer===auth.user.id)return send(res,400,{error:"A valid peer_id is required"},id);
    result=await rest("tikora_inbox_preferences?select=peer_id,muted_messages,muted_calls,pinned,bubble_style,alert_tone,updated_at&user_id=eq."+auth.user.id+"&peer_id=eq."+peer,auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="PATCH"&&url.pathname==="/v1/inbox/preferences"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    if(!uuidPattern.test(String(payload.peer_id||"")))return send(res,400,{error:"A valid peer_id is required"},id);
    result=await rpc("set_tikora_inbox_preferences",auth.authorization,{p_peer_id:payload.peer_id,p_muted_messages:payload.muted_messages,p_muted_calls:payload.muted_calls,p_pinned:payload.pinned,p_bubble_style:payload.bubble_style||"classic",p_alert_tone:payload.alert_tone||"default"});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/blocks"){
    result=await rest("blocks?select=blocked_id,created_at&blocker_id=eq."+auth.user.id+"&order=created_at.desc",auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
   const blockMatch=url.pathname.match(/^\/v1\/blocks\/([0-9a-f-]{36})$/i);
   if(blockMatch&&uuidPattern.test(blockMatch[1])&&["POST","DELETE"].includes(req.method)){
    if(blockMatch[1]===auth.user.id)return send(res,400,{error:"You cannot block yourself"},id);
    result=await rpc(req.method==="POST"?"block_tikora_user":"unblock_tikora_user",auth.authorization,{p_blocked_id:blockMatch[1]});
    return send(res,result.status,parse(result.body),id);
   }
  }
 return null;
}
module.exports={handleMessaging};
