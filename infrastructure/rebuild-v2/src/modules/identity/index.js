"use strict";

/** Backend feature module: identity. Owns its route handlers and application-facing operations. */
async function handleIdentity(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="identity"&&req.method==="GET"&&url.pathname==="/v1/me"){
   const p=await rest("profiles?select=id,username,display_name,bio,avatar_url,creator_level,created_at&id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   if(p.status>=400)return send(res,p.status,{error:"Profile lookup failed",requestId:id},id);
   const w=await rest("wallets?select=coins&user_id=eq."+encodeURIComponent(auth.user.id),auth.authorization);
   return send(res,200,{user:{id:auth.user.id,email:auth.user.email||null},profile:parse(p.body)[0]||null,wallet:w.status<400?(parse(w.body)[0]||null):null},id);
  }
 return null;
}
module.exports={handleIdentity};
