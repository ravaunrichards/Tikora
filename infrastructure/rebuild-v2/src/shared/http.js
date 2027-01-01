"use strict";
const MAX_BODY=1024*1024;
function send(res,status,body,id){const text=JSON.stringify(body);res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(text),"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","x-request-id":id});res.end(text);}
function bodyOf(req){return new Promise((resolve,reject)=>{const chunks=[];let size=0;req.on("data",c=>{size+=c.length;if(size>MAX_BODY){reject(Object.assign(new Error("Request body too large"),{statusCode:413}));req.destroy();return;}chunks.push(c);});req.on("end",()=>resolve(Buffer.concat(chunks)));req.on("error",reject);});}
function parse(body){try{return JSON.parse(body);}catch{return {error:"invalid_upstream_response"};}}
function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms));}
async function fetchWithRetry(fetcher,url,init={},options={}){
 const timeoutMs=options.timeoutMs||20000,retries=Number.isInteger(options.retries)?options.retries:1,retryStatuses=options.retryStatuses||[502,503,504],retryDelayMs=options.retryDelayMs??750;
 let lastError;
 for(let attempt=0;attempt<=retries;attempt++){
  try{
   const response=await fetcher(url,{...init,signal:AbortSignal.timeout(timeoutMs)});
   if(attempt<retries&&retryStatuses.includes(response.status)){try{await response.body?.cancel();}catch{}await delay(retryDelayMs);continue;}
   return response;
  }catch(error){lastError=error;if(attempt>=retries)throw error;await delay(retryDelayMs);}
 }
 throw lastError||new Error("upstream_request_failed");
}
module.exports={send,bodyOf,parse,delay,fetchWithRetry};
