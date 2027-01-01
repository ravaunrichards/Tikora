"use strict";

/** admin backend feature: routes and application operations owned by this module. */
async function handleAdmin(ctx){
 const {req,res,url,id,domainRole,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="admin"){
   if(req.method==="GET"&&url.pathname==="/v1/dashboard"){result=await rpc("admin_get_dashboard",auth.authorization);return send(res,result.status,parse(result.body),id);}
   if(req.method==="GET"&&url.pathname==="/v1/reports"){result=await rpc("admin_list_reports",auth.authorization);return send(res,result.status,parse(result.body),id);}
   const reportMatch=url.pathname.match(/^\/v1\/reports\/([0-9a-f-]{36})$/i);
   if(req.method==="PATCH"&&reportMatch&&uuidPattern.test(reportMatch[1])){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    result=await rpc("admin_update_report",auth.authorization,{p_report_id:reportMatch[1],p_status:payload.status});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/accounts"){
    result=await rpc("admin_list_accounts",auth.authorization,{p_search:String(url.searchParams.get("search")||"").slice(0,120)});
    return send(res,result.status,parse(result.body),id);
   }
   const accountMatch=url.pathname.match(/^\/v1\/accounts\/([0-9a-f-]{36})\/status$/i);
   if(req.method==="PATCH"&&accountMatch&&uuidPattern.test(accountMatch[1])){
    const payload=await jsonBody();if(!payload)return send(res,400,{error:"Invalid JSON body"},id);
    result=await rpc("admin_set_account_status",auth.authorization,{p_user_id:accountMatch[1],p_status:payload.status,p_reason:payload.reason||""});
    return send(res,result.status,parse(result.body),id);
   }
   if(req.method==="GET"&&url.pathname==="/v1/audit-log"){result=await rpc("admin_list_audit_log",auth.authorization);return send(res,result.status,parse(result.body),id);}
  }
  return send(res,404,{error:"route_not_found",service:domainRole,requestId:id},id);
 return null;
}
module.exports={handleAdmin};
