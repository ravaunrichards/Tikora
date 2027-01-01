"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {featureModules}=require("../src/modules");
const {ROLES}=require("../src/shared/service-registry");
test("every gateway domain has a dedicated feature-owned route handler",()=>{
 assert.deepEqual(Object.keys(featureModules).sort(),[...ROLES].sort());
 for(const role of ROLES)assert.equal(typeof featureModules[role],"function",role+" must export a handler");
});
test("feature module registry is immutable",()=>assert.equal(Object.isFrozen(featureModules),true));
test("shared security exports remain available to the runtime",()=>{
 const security=require("../src/shared/security");
 for(const name of ["equalSecret","isPublicSupabaseApiKey","resolvePublicSupabaseApiKey"])assert.equal(typeof security[name],"function");
});
