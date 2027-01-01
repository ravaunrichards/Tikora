"use strict";

/** Backend feature module: live. Owns its route handlers and application-facing operations. */
async function handleLive(ctx){
 const {req,res,url,id,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="live"&&req.method==="POST"&&url.pathname==="/v1/token"){
   let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
   result=await edge("livekit-token",auth.authorization,payload);return send(res,result.status,parse(result.body),id);
  }
 return null;
}
module.exports={handleLive};
