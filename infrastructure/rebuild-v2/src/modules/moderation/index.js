"use strict";

/** Backend feature module: moderation. Owns its route handlers and application-facing operations. */
async function handleModeration(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="moderation"){
   if(req.method==="POST"&&url.pathname==="/v1/reports"){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    if(!uuidPattern.test(String(payload.reported_user_id||"")))return send(res,400,{error:"A valid reported_user_id is required"},id);
    result=await rpc("submit_tikora_user_report",auth.authorization,{p_reported_user_id:payload.reported_user_id,p_reason:payload.reason,p_details:payload.details||null,p_source:payload.source||"profile"});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/reports"){
    result=await rest("tikora_user_reports?select=id,reported_user_id,reason,details,source,status,created_at&reporter_id=eq."+auth.user.id+"&order=created_at.desc&limit=50",auth.authorization);
    return send(res,result.status,parse(result.body),id);
   }
  }
 return null;
}
module.exports={handleModeration};
