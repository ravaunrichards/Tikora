#!/usr/bin/env node
import { createHash, createPrivateKey, generateKeyPairSync, randomUUID, sign } from "node:crypto";
import { createSocket } from "node:dgram";
import { chmod, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir, platform } from "node:os";
import { join } from "node:path";

const VERSION = "0.1.0";
const DEFAULT_DATA_DIR = platform() === "win32"
  ? join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "TIKORA", "VisionGateway")
  : join(homedir(), ".local", "share", "tikora-vision-gateway");
const API_BASE = String(process.env.TIKORA_VISION_GATEWAY_URL || "").replace(/\/+$/, "");
const DATA_DIR = process.env.TIKORA_VISION_DATA_DIR || DEFAULT_DATA_DIR;
const IDENTITY_PATH = join(DATA_DIR, "gateway-identity.json");
const SITE_NAME = String(process.env.TIKORA_VISION_SITE_NAME || "").trim().slice(0, 160);
const GATEWAY_NAME = String(process.env.TIKORA_VISION_GATEWAY_NAME || "TIKORA Vision Gateway").trim().slice(0, 100);
const INTERVAL_MS = Math.max(15, Math.min(3600, Number(process.env.TIKORA_VISION_INTERVAL_SECONDS || 60))) * 1000;
const DISCOVERY_MS = Math.max(1000, Math.min(15000, Number(process.env.TIKORA_VISION_DISCOVERY_MS || 5000)));
const ONVIF_GROUP = "239.255.255.250";
const ONVIF_PORT = 3702;

function log(message, details = {}) {
  process.stdout.write(JSON.stringify({
    time: new Date().toISOString(),
    service: "tikora-vision-gateway",
    version: VERSION,
    message,
    ...details,
  }) + "\n");
}

function requiredApi() {
  if (!API_BASE || !/^https:\/\/[^/]+/i.test(API_BASE)) {
    throw new Error("Set TIKORA_VISION_GATEWAY_URL to the HTTPS Supabase Vision gateway endpoint.");
  }
}

function rawPublicKey(publicKey) {
  const der = publicKey.export({ format: "der", type: "spki" });
  if (der.length < 32) throw new Error("Unexpected Ed25519 public key format.");
  return der.subarray(der.length - 32);
}
function base64Url(value) {
  return Buffer.from(value).toString("base64url");
}
function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function saveIdentity(identity) {
  await mkdir(DATA_DIR, { recursive: true, mode: 0o700 });
  const temporary = IDENTITY_PATH + ".tmp";
  await writeFile(temporary, JSON.stringify(identity, null, 2) + "\n", { mode: 0o600, flag: "w" });
  await chmod(temporary, 0o600).catch(() => {});
  await rename(temporary, IDENTITY_PATH);
  await chmod(IDENTITY_PATH, 0o600).catch(() => {});
}
async function loadIdentity() {
  try {
    const identity = JSON.parse(await readFile(IDENTITY_PATH, "utf8"));
    if (identity?.version !== 1 || typeof identity.gatewayId !== "string" || typeof identity.privateKeyPkcs8 !== "string") {
      throw new Error("Stored Vision gateway identity is invalid. Revoke and pair a replacement gateway.");
    }
    return identity;
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}
async function api(path, bodyText, headers = {}) {
  const response = await fetch(API_BASE + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: bodyText,
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  if (!response.ok) {
    throw new Error("Vision gateway API request failed: " + (data?.error || "http_" + response.status));
  }
  return data;
}
async function pairGateway(code) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code || "")) {
    throw new Error("Set TIKORA_VISION_PAIRING_CODE to the one-time code from TIKORA Vision.");
  }
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const publicBytes = rawPublicKey(publicKey);
  const publicKeyEncoded = base64Url(publicBytes);
  const claimBody = JSON.stringify({
    code,
    name: GATEWAY_NAME,
    public_key: publicKeyEncoded,
    operating_system: platform(),
    agent_version: VERSION,
    capabilities: {
      onvifDiscovery: true,
      inventorySync: true,
      signedHeartbeat: true,
      mediaStreaming: false,
      ptzControl: false,
      twoWayAudio: false,
      recording: false,
    },
  });
  const claim = await api("/v1/pairing/claim", claimBody);
  if (!claim?.pairing_id || !claim?.challenge) throw new Error("Vision pairing returned an incomplete challenge.");
  const signature = sign(null, Buffer.from(claim.pairing_id + "\n" + claim.challenge), privateKey);
  const completed = await api("/v1/pairing/complete", JSON.stringify({
    pairing_id: claim.pairing_id,
    challenge: claim.challenge,
    signature: base64Url(signature),
  }));
  if (completed?.status !== "paired" || completed?.gateway_id !== claim.gateway_id) {
    throw new Error("Vision gateway pairing could not be verified.");
  }
  const identity = {
    version: 1,
    gatewayId: completed.gateway_id,
    publicKey: publicKeyEncoded,
    privateKeyPkcs8: privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
    pairedAt: new Date().toISOString(),
  };
  await saveIdentity(identity);
  log("gateway_paired", { gatewayId: identity.gatewayId, dataDirectory: DATA_DIR });
  return identity;
}

function signedHeaders(identity, path, bodyText) {
  const timestamp = String(Date.now());
  const nonce = randomUUID();
  const canonical = ["POST", new URL(API_BASE + path).pathname, timestamp, nonce, sha256(bodyText)].join("\n");
  const privateKey = createPrivateKey({
    key: Buffer.from(identity.privateKeyPkcs8, "base64"),
    format: "der",
    type: "pkcs8",
  });
  const signature = sign(null, Buffer.from(canonical), privateKey);
  return {
    "x-tikora-vision-gateway-id": identity.gatewayId,
    "x-tikora-vision-timestamp": timestamp,
    "x-tikora-vision-nonce": nonce,
    "x-tikora-vision-signature": base64Url(signature),
  };
}
async function signedPost(identity, path, value) {
  const bodyText = JSON.stringify(value);
  return api(path, bodyText, signedHeaders(identity, path, bodyText));
}
function decodeXmlEntities(value) {
  return value.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'");
}
function tagValue(xml, localName) {
  const pattern = "<(?:[A-Za-z0-9_]+:)?" + localName + "\\b[^>]*>([\\s\\S]*?)</(?:[A-Za-z0-9_]+:)?" + localName + "\\s*>";
  const match = xml.match(new RegExp(pattern, "i"));
  return match ? decodeXmlEntities(match[1].trim()) : "";
}
function scopeValue(scopes, name) {
  const match = scopes.match(new RegExp("(?:^|/)name/" + name + "/([^ ]+)", "i"));
  if (!match) return "";
  try { return decodeURIComponent(match[1]); } catch { return match[1]; }
}
function cameraKey(endpoint, xaddrs, ip) {
  return "onvif:" + sha256(endpoint || xaddrs || ip).slice(0, 48);
}

async function discoverOnvifCameras() {
  return await new Promise((resolveDiscovery, rejectDiscovery) => {
    const socket = createSocket({ type: "udp4", reuseAddr: true });
    const cameras = new Map();
    let finished = false;
    let discoveryTimer;
    const finish = (error) => {
      if (finished) return;
      finished = true;
      clearTimeout(discoveryTimer);
      try { socket.close(); } catch {}
      if (error) rejectDiscovery(error);
      else resolveDiscovery([...cameras.values()]);
    };
    socket.on("error", finish);
    socket.on("message", (buffer, remote) => {
      const xml = buffer.toString("utf8");
      if (!xml.includes("NetworkVideoTransmitter") && !xml.includes("XAddrs")) return;
      const xaddrs = tagValue(xml, "XAddrs").split(/\s+/).filter(Boolean);
      const endpointOpen = xml.indexOf("EndpointReference");
      const endpointStart = endpointOpen >= 0 ? xml.indexOf(">", endpointOpen) : -1;
      const endpointEnd = endpointStart >= 0 ? xml.indexOf("</", endpointStart) : -1;
      const endpointBlock = endpointEnd >= 0 ? xml.slice(endpointStart + 1, endpointEnd) : "";
      const endpoint = endpointBlock ? tagValue(endpointBlock, "Address") : "";
      const scopes = tagValue(xml, "Scopes");
      const manufacturer = scopeValue(scopes, "hardware") || scopeValue(scopes, "name");
      const model = scopeValue(scopes, "hardware") || "";
      const key = cameraKey(endpoint, xaddrs.join(" "), remote.address);
      const label = [manufacturer, model].filter(Boolean).join(" ").trim();
      cameras.set(key, {
        camera_key: key,
        name: label || "ONVIF camera",
        manufacturer: manufacturer || null,
        model: model || null,
        source_protocol: "onvif",
        state: "discovered",
        location_label: SITE_NAME || null,
        capabilities: {
          onvifDiscovery: true,
          serviceEndpointsAdvertised: xaddrs.length > 0,
          mediaStreaming: false,
          ptz: false,
          audioInput: false,
          audioOutput: false,
        },
      });
    });
    socket.bind(0, "0.0.0.0", () => {
      try { socket.addMembership(ONVIF_GROUP); }
      catch (error) { finish(new Error("Could not join ONVIF discovery multicast group: " + error.message)); return; }
      const messageId = "urn:uuid:" + randomUUID();
      const probe = '<?xml version="1.0" encoding="UTF-8"?>' +
        '<e:Envelope xmlns:e="http://www.w3.org/2003/05/soap-envelope" xmlns:w="http://schemas.xmlsoap.org/ws/2004/08/addressing" xmlns:d="http://schemas.xmlsoap.org/ws/2005/04/discovery" xmlns:dn="http://www.onvif.org/ver10/network/wsdl">' +
        '<e:Header><w:MessageID>' + messageId + '</w:MessageID><w:To>urn:schemas-xmlsoap-org:ws:2005:04:discovery</w:To>' +
        '<w:Action>http://schemas.xmlsoap.org/ws/2005/04/discovery/Probe</w:Action></e:Header>' +
        '<e:Body><d:Probe><d:Types>dn:NetworkVideoTransmitter</d:Types></d:Probe></e:Body></e:Envelope>';
      socket.send(Buffer.from(probe, "utf8"), ONVIF_PORT, ONVIF_GROUP, (error) => {
        if (error) finish(error);
      });
      discoveryTimer = setTimeout(() => finish(), DISCOVERY_MS);
    });
  });
}

async function syncOnce(identity) {
  const heartbeat = await signedPost(identity, "/v1/gateway/heartbeat", {});
  const cameras = await discoverOnvifCameras();
  await signedPost(identity, "/v1/gateway/inventory", { cameras, sensors: [] });
  log("inventory_sync_complete", {
    gatewayId: identity.gatewayId,
    gatewayStatus: heartbeat?.status || "unknown",
    onvifCamerasDiscovered: cameras.length,
    streamsStarted: 0,
  });
}

async function main() {
  requiredApi();
  let identity = await loadIdentity();
  if (!identity) {
    const pairingCode = process.env.TIKORA_VISION_PAIRING_CODE || "";
    delete process.env.TIKORA_VISION_PAIRING_CODE;
    identity = await pairGateway(pairingCode);
  }
  await syncOnce(identity);
  if (process.argv.includes("--once") || process.env.TIKORA_VISION_ONCE === "1") return;
  log("gateway_agent_started", { gatewayId: identity.gatewayId, intervalSeconds: INTERVAL_MS / 1000 });
  const timer = setInterval(() => {
    syncOnce(identity).catch((error) => log("sync_failed", { reason: error.message }));
  }, INTERVAL_MS);
  const stop = () => {
    clearInterval(timer);
    log("gateway_agent_stopped");
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
}

main().catch((error) => {
  log("gateway_agent_failed", { reason: error.message });
  process.exitCode = 1;
});
