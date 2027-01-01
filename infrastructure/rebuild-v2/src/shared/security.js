"use strict";
const crypto=require("node:crypto");
function equalSecret(a,b){if(!a||!b)return false;const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&crypto.timingSafeEqual(x,y);}

function isPublicSupabaseApiKey(value){const key=typeof value==="string"?value.trim():"";if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;const parts=key.split(".");if(parts.length!==3)return false;try{return JSON.parse(Buffer.from(parts[1],"base64url").toString("utf8"))?.role==="anon";}catch{return false;}}

function resolvePublicSupabaseApiKey(env){const candidates=[env.SUPABASE_PUBLISHABLE_API_KEY,env.SUPABASE_PUBLIC_ANON_API_KEY,env.TIKORA_SHARED_SUPABASE_CLIENT_KEY,env.SUPABASE_PUBLISHABLE_KEY,env.SUPABASE_ANON_KEY];return candidates.map(value=>typeof value==="string"?value.trim():"").find(isPublicSupabaseApiKey)||"";}
module.exports={equalSecret,isPublicSupabaseApiKey,resolvePublicSupabaseApiKey};
