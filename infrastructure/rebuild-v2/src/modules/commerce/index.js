"use strict";

/** commerce backend feature: routes and application operations owned by this module. */
async function handleCommerce(ctx){
 const {req,res,url,id,domainRole,auth,env,fetcher,rest,rpc,edge,send,parse,bodyOf,crypto,jsonBody,uuidPattern}=ctx;
 let result;
 if(domainRole==="commerce"&&req.method==="GET"&&url.pathname==="/v1/coin-packages"){
   result=await rest("wallet_topup_packages?select=id,label,coins,amount,currency_code,active&active=eq.true&order=amount.asc",auth.authorization);
   return send(res,result.status,parse(result.body),id);
  }
  if(domainRole==="commerce"&&req.method==="POST"){
   const edgeRoutes={"/v1/checkout/orders":"paypal-create-order","/v1/checkout/capture":"paypal-capture-order","/v1/paypal/public-config":"paypal-public-config","/v1/paypal/sandbox-wallet":"paypal-sandbox-wallet"};
   const functionName=edgeRoutes[url.pathname];
   if(functionName){let payload;try{payload=JSON.parse((await bodyOf(req)).toString("utf8"));}catch{return send(res,400,{error:"Invalid JSON body"},id);}
    result=await edge(functionName,auth.authorization,payload);return send(res,result.status,parse(result.body),id);}
  }
 return null;
}
module.exports={handleCommerce};
