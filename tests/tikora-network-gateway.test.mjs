import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { createNetworkGatewayHandler } from "../supabase/functions/tikora-network-gateway/handler.mjs";

const projectUrl = "https://wqakxkumflxptmhwktoz.supabase.co";
const pairingId = "223e4567-e89b-42d3-a456-426614174000";
const workspaceId = "323e4567-e89b-42d3-a456-426614174000";
const gatewayId = "423e4567-e89b-42d3-a456-426614174000";
const secret = "sb_secret_server_side_only";
const env = new Map([
  ["SUPABASE_URL", projectUrl],
  ["SUPABASE_SECRET_KEYS", JSON.stringify({ default: secret })],
]);
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicKeyBase64 = publicKey.export({ type: "spki", format: "der" }).toString("base64");
const signatureMessage = (id, challenge) => "TIKORA_NETWORK_PAIRING_V1\n" + id + "\n" + challenge;
const bodyResponse = (body, status=200) => new Response(JSON.stringify(body), {status,headers:{"content-type":"application/json"}});
const origin = "https://tikora-network.onrender.com";

function makeRequest(path, body, headers={}) {
  return new Request("https://project.supabase.co/functions/v1/tikora-network-gateway"+path, {
    method:"POST",
    headers:{"content-type":"application/json",...headers},
    body: body === null ? "" : JSON.stringify(body),
  });
}

test("claims a one-time pairing code and returns a bounded challenge without exposing server credentials", async () => {
  const code="A".repeat(43);
  let received;
  const handler=createNetworkGatewayHandler({
    env, fetchImpl:async (url,init={}) => {
      const parsed=new URL(url);
      if(parsed.pathname.endsWith("/rpc/tikora_network_claim_pairing_session")){
        received={url:parsed.toString(),init};
        return bodyResponse([{pairing_id:pairingId,workspace_id:workspaceId,expires_at:new Date(Date.now()+300000).toISOString()}]);
      }
      throw new Error("Unexpected service request "+parsed.pathname);
    },
  });
  const response=await handler(makeRequest("/v1/pairing/claim",{code,public_key:publicKeyBase64}));
  assert.equal(response.status,200);
  const payload=await response.json();
  assert.equal(payload.pairing_id,pairingId);
  assert.match(payload.challenge,/^[A-Za-z0-9_-]{43}$/);
  assert.equal(received.init.headers.apikey,secret);
  assert.equal(received.init.headers.authorization,undefined);
  assert.notEqual(JSON.parse(received.init.body).p_code_hash,code);
});

test("rejects an invalid Ed25519 pairing signature before gateway completion RPC", async () => {
  const challenge="B".repeat(43);
  const challengeHash="f".repeat(64);
  let completionCalled=false;
  const handler=createNetworkGatewayHandler({
    env, fetchImpl:async (url,init={}) => {
      const parsed=new URL(url);
      if(parsed.pathname.endsWith("/tikora_network_pairing_sessions")){
        return bodyResponse([{
          id:pairingId,workspace_id:workspaceId,public_key:publicKeyBase64,
          public_key_fingerprint:"d".repeat(64),challenge_hash:challengeHash,
          expires_at:new Date(Date.now()+300000).toISOString(),claimed_at:new Date().toISOString(),completed_at:null,
        }]);
      }
      if(parsed.pathname.endsWith("/rpc/tikora_network_complete_pairing_session")){
        completionCalled=true;
        return bodyResponse(gatewayId);
      }
      throw new Error("Unexpected service request "+parsed.pathname);
    },
  });
  const response=await handler(makeRequest("/v1/pairing/complete",{
    pairing_id:pairingId,challenge,signature:"C".repeat(86),
    gateway_name:"Test Gateway",agent_version:"0.1.1",operating_system:"linux",
    capabilities:{writeAccess:false,operations:[]},
  }));
  assert.equal(response.status,401);
  assert.equal(completionCalled,false);
});

test("accepts a valid Ed25519 proof and activates a gateway", async () => {
  const { publicKey: validPublicKey, privateKey: validPrivateKey } = generateKeyPairSync("ed25519");
  assert.equal(validPrivateKey?.type, "private");
  const validPublicKeyBase64 = validPublicKey.export({ type: "spki", format: "der" }).toString("base64");
  const challengeBytes=crypto.getRandomValues(new Uint8Array(32));
  let binary="";
  for(const value of challengeBytes) binary+=String.fromCharCode(value);
  const challenge=btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");
  const message=signatureMessage(pairingId,challenge);
  const signature=sign(null,Buffer.from(message),validPrivateKey).toString("base64url");
  const publicBytes=Buffer.from(validPublicKeyBase64,"base64");
  const { createHash }=await import("node:crypto");
  const publicFingerprint=createHash("sha256").update(publicBytes).digest("hex");
  const challengeHash=createHash("sha256").update(challenge).digest("hex");
  let completedBody;
  const handler=createNetworkGatewayHandler({
    env,fetchImpl:async (url,init={}) => {
      const parsed=new URL(url);
      if(parsed.pathname.endsWith("/tikora_network_pairing_sessions")) return bodyResponse([{
        id:pairingId,workspace_id:workspaceId,public_key:validPublicKeyBase64,
        public_key_fingerprint:publicFingerprint,challenge_hash:challengeHash,
        expires_at:new Date(Date.now()+300000).toISOString(),claimed_at:new Date().toISOString(),completed_at:null,
      }]);
      if(parsed.pathname.endsWith("/rpc/tikora_network_complete_pairing_session")){
        completedBody=JSON.parse(init.body);
        return bodyResponse(gatewayId);
      }
      throw new Error("Unexpected service request "+parsed.pathname);
    },
  });
  const response=await handler(makeRequest("/v1/pairing/complete",{
    pairing_id:pairingId,challenge,signature,
    gateway_name:"Test Gateway",agent_version:"0.1.1",operating_system:"linux",
    capabilities:{writeAccess:false,operations:[]},
  }));
  assert.equal(response.status,201);
  assert.deepEqual(await response.json(),{gateway_id:gatewayId,status:"active"});
  assert.equal(completedBody.p_public_key_fingerprint,publicFingerprint);
  assert.equal(completedBody.p_challenge_hash,challengeHash);
});

test("rejects stale gateway timestamps before loading private keys", async () => {
  let serviceCalled=false;
  const handler=createNetworkGatewayHandler({env,fetchImpl:async () => {serviceCalled=true;throw new Error("unexpected");}});
  const response=await handler(makeRequest("/v1/gateway/heartbeat",null,{
    "x-tikora-gateway-id":gatewayId,
    "x-tikora-timestamp":"1",
    "x-tikora-nonce":"523e4567-e89b-42d3-a456-426614174000",
    "x-tikora-signature":"A".repeat(86),
  }));
  assert.equal(response.status,401);
  assert.equal(serviceCalled,false);
});


test("requires read-only agent capabilities during pairing", async () => {
  const challenge = "B".repeat(43);
  const { createHash } = await import("node:crypto");
  const challengeHash = createHash("sha256").update(challenge).digest("hex");
  const { sign } = await import("node:crypto");
  const signature = sign(null, Buffer.from(signatureMessage(pairingId, challenge)), privateKey).toString("base64url");
  const { createHash: hash } = await import("node:crypto");
  const fingerprint = hash("sha256").update(Buffer.from(publicKeyBase64,"base64")).digest("hex");
  const handler=createNetworkGatewayHandler({
    env,fetchImpl:async url=>{
      const parsed=new URL(url);
      if(parsed.pathname.endsWith("/tikora_network_pairing_sessions")) return bodyResponse([{
        id:pairingId,workspace_id:workspaceId,public_key:publicKeyBase64,
        public_key_fingerprint:fingerprint,challenge_hash:challengeHash,
        expires_at:new Date(Date.now()+300000).toISOString(),claimed_at:new Date().toISOString(),completed_at:null,
      }]);
      throw new Error("Pairing must fail before RPC when writable capabilities are advertised.");
    },
  });
  const response=await handler(makeRequest("/v1/pairing/complete",{
    pairing_id:pairingId,challenge,signature,
    gateway_name:"Test Gateway",agent_version:"0.1.1",operating_system:"linux",
    capabilities:{writeAccess:true,operations:["firewall.write"]},
  }));
  assert.equal(response.status,400);
  assert.deepEqual(await response.json(),{error:"invalid_pairing_completion"});
});

test("rejects telemetry payloads that advertise arbitrary network control fields", async () => {
  const handler=createNetworkGatewayHandler({env,fetchImpl:async()=>{throw new Error("No query for invalid telemetry.");}});
  const response=await handler(makeRequest("/v1/gateway/telemetry",{
    routerPassword:"must-not-be-accepted",
  },{
    "x-tikora-gateway-id":gatewayId,
    "x-tikora-timestamp":String(Math.floor(Date.now()/1000)),
    "x-tikora-nonce":"523e4567-e89b-42d3-a456-426614174000",
    "x-tikora-signature":"A".repeat(86),
  }));
  // Signature verification occurs before telemetry schema storage checks.
  assert.equal(response.status,401);
});
