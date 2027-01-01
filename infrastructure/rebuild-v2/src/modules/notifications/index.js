"use strict";

/** Backend feature module: notifications. Owns its route handlers and application-facing operations. */
async function handleNotifications(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="notifications"&&req.method==="GET"&&url.pathname==="/v1/notifications"){
   const limit=Math.min(100,Math.max(1,Number(url.searchParams.get("limit")||30)));
   result=await rest("user_notifications?select=id,notification_type,title,body,reference_id,read_at,created_at&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
 return null;
}
module.exports={handleNotifications};
