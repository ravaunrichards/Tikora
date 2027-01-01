"use strict";
const fs=require("node:fs");
const path=require("node:path");
const root=path.resolve(__dirname,"..","src");
const roles=["identity","social","live","messaging","media","commerce","notifications","moderation","admin"];
const failures=[];
for(const file of ["shared/http.js","shared/security.js","shared/service-registry.js","modules/index.js"])if(!fs.existsSync(path.join(root,file)))failures.push("Missing shared module: "+file);
for(const role of roles){const file=path.join(root,"modules",role,"index.js");if(!fs.existsSync(file)){failures.push("Missing feature module: "+role);continue;}const source=fs.readFileSync(file,"utf8");if(!source.includes("module.exports"))failures.push("Feature module has no public export: "+role);if(!source.includes("domainRole===\""+role+"\""))failures.push("Feature module does not own its route dispatch: "+role);}
const registry=fs.readFileSync(path.join(root,"modules","index.js"),"utf8");
for(const role of roles)if(!registry.includes('require("./'+role+'")'))failures.push("Feature registry missing module: "+role);
const server=fs.readFileSync(path.join(root,"server.js"),"utf8");
if(!server.includes("featureModules[domainRole]"))failures.push("Server does not dispatch through the feature registry.");
for(const role of roles)if(server.includes('if(domainRole==="'+role+'"'))failures.push("Feature route implementation leaked back into server.js: "+role);
if(failures.length){console.error(failures.join("\n"));process.exitCode=1;}else console.log("Feature module architecture verified: "+roles.length+" owned backend modules and shared runtime boundaries.");
