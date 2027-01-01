"use strict";

/** social backend feature: routes and application operations owned by this module. */
async function handleSocial(ctx){
 const {req,res,url,id,domainRole,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="social"&&req.method==="GET"&&url.pathname==="/v1/feed"){
   const limit=Math.min(50,Math.max(1,Number(url.searchParams.get("limit")||20)));
   result=await rest("posts?select=id,author_id,body,media_url,media_type,topic,visibility,created_at&visibility=eq.public&order=created_at.desc&limit="+limit,auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
 return null;
}
module.exports={handleSocial};
