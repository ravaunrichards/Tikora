"use strict";
const ROLES=["identity","social","live","messaging","media","commerce","notifications","moderation","admin"];
const ENV=Object.fromEntries(ROLES.map(r=>[r,r.toUpperCase()+"_SERVICE_URL"]));
function serviceRegistry(env){return Object.fromEntries(ROLES.map(r=>[r,env[ENV[r]]?String(env[ENV[r]]).replace(/\/+$/,""):null]));}
module.exports={ROLES,ENV,serviceRegistry};
