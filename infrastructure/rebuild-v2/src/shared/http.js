"use strict";
function send(res,status,body,id){const text=JSON.stringify(body);res.writeHead(status,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(text),"cache-control":"no-store","x-content-type-options":"nosniff","referrer-policy":"no-referrer","x-frame-options":"DENY","x-request-id":id});res.end(text);}

function bodyOf(req){return new Promise((resolve,reject)=>{const chunks=[];let size=0;req.on("data",c=>{size+=c.length;if(size>MAX_BODY){reject(Object.assign(new Error("Request body too large"),{statusCode:413}));req.destroy();return;}chunks.push(c);});req.on("end",()=>resolve(Buffer.concat(chunks)));req.on("error",reject);});}

function parse(body){try{return JSON.parse(body);}catch{return {error:"invalid_upstream_response"};}}

function delay(ms){return new Promise(resolve=>setTimeout(resolve,ms));}

async function fetchWithRetry(fetcher,url,init={}
module.exports={send,bodyOf,parse,delay,fetchWithRetry};
