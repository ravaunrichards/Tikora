"use strict";

/** Backend feature module: media. Owns its route handlers and application-facing operations. */
async function handleMedia(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="media"&&req.method==="GET"&&url.pathname==="/v1/music/search"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const term=String(url.searchParams.get("term")||"").slice(0,500);
   if(!term.trim())return send(res,400,{error:"A music search term is required."},id);
   const limit=Math.min(60,Math.max(1,Number(url.searchParams.get("limit")||20)));
   const params=new URLSearchParams({term,limit:String(limit),sort:"Relevance",order:"desc"});
   const upstream=await fetcher("https://api.epidemicsound.com/v0/tracks/search?"+params.toString(),{headers:{accept:"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":crypto.createHash("sha256").update(auth.user.id).digest("hex")},signal:AbortSignal.timeout(12000)});
   const payload=await upstream.text();
   return send(res,upstream.status,parse(payload),id);
  }
  if(domainRole==="media"&&req.method==="GET"&&url.pathname==="/v1/music/collections"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const limit=Math.min(20,Math.max(1,Number(url.searchParams.get("limit")||20)));
   const params=new URLSearchParams({limit:String(limit),excludeField:"tracks"});
   const upstream=await fetcher("https://api.epidemicsound.com/v0/collections?"+params.toString(),{headers:{accept:"application/json",authorization:"Bearer "+apiKey},signal:AbortSignal.timeout(12000)});
   return send(res,upstream.status,parse(await upstream.text()),id);
  }
  const musicDownload=url.pathname.match(/^\/v1\/music\/tracks\/([A-Za-z0-9_-]{1,64})\/download$/);
  if(domainRole==="media"&&req.method==="GET"&&musicDownload){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   const quality=url.searchParams.get("quality")==="normal"?"normal":"high";
   const partnerUserId=crypto.createHash("sha256").update(auth.user.id).digest("hex");
   const details=await fetcher("https://api.epidemicsound.com/v0/tracks/"+encodeURIComponent(musicDownload[1])+"/download?format=mp3&quality="+quality,{headers:{accept:"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":partnerUserId},signal:AbortSignal.timeout(15000)});
   if(!details.ok)return send(res,details.status,parse(await details.text()),id);
   const download=await details.json();
   if(typeof download.url!=="string"||!download.url.startsWith("https://"))return send(res,502,{error:"Music provider returned an invalid download URL."},id);
   const audio=await fetcher(download.url,{signal:AbortSignal.timeout(60000)});
   if(!audio.ok)return send(res,502,{error:"Licensed music file could not be retrieved."},id);
   const bytes=Buffer.from(await audio.arrayBuffer());
   if(!bytes.length||bytes.length>50*1024*1024)return send(res,413,{error:"Licensed audio file exceeds the 50 MB limit."},id);
   res.writeHead(200,{"content-type":"audio/mpeg","content-length":bytes.length,"cache-control":"private, no-store","x-content-type-options":"nosniff","x-request-id":id});
   return res.end(bytes);
  }
  if(domainRole==="media"&&req.method==="POST"&&url.pathname==="/v1/music/usage"){
   const apiKey=env.EPIDEMIC_SOUND_API_KEY||"";
   if(!apiKey)return send(res,503,{error:"licensed_music_provider_not_configured"},id);
   let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
   const trackIds=Array.isArray(payload.trackIds)?payload.trackIds.filter(x=>typeof x==="string"&&x.length<=64).slice(0,50):[];
   const platforms=["YOUTUBE","TWITTER","TWITCH","FACEBOOK","INSTAGRAM","TIKTOK","OTHER","LOCAL"];
   const platform=platforms.includes(payload.platform)?payload.platform:"OTHER";
   if(!trackIds.length)return send(res,400,{error:"At least one licensed track ID is required."},id);
   const upstream=await fetcher("https://api.epidemicsound.com/v0/usage",{method:"POST",headers:{accept:"application/json","content-type":"application/json",authorization:"Bearer "+apiKey,"x-partner-user-id":crypto.createHash("sha256").update(auth.user.id).digest("hex")},body:JSON.stringify({eventType:"EXPORTED",platform,trackIds}),signal:AbortSignal.timeout(15000)});
   const text=await upstream.text();
   return upstream.ok?send(res,200,{reported:true,providerResponse:text?parse(text):null},id):send(res,upstream.status,parse(text),id);
  }
  const jsonBody=async()=>{try{const raw=await bodyOf(req);return raw.length?JSON.parse(raw.toString("utf8")):{};}catch{return null;}};
  const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 return null;
}
module.exports={handleMedia};
