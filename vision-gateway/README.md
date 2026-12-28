# TIKORA Vision Gateway Agent

This is a standalone local CCTV gateway identity. It is separate from TIKORA Network host telemetry.

## Current capabilities

- One-time TIKORA Vision pairing using a five-minute code.
- Ed25519 key generation and a private key stored locally.
- Signed heartbeat requests and replay-resistant nonce headers.
- Read-only ONVIF WS-Discovery for NetworkVideoTransmitter devices.
- Camera inventory metadata sync; never uploads RTSP URLs, usernames, passwords or video.
- Sensor and event API endpoints are available; physical sensor drivers are not included.

Not implemented: RTSP media ingest, WebRTC relaying, NVR recording, PTZ, intercom or sensor-bus drivers. Discovery does not prove a camera stream is online.

## Requirements

- Node.js 20 or later.
- HTTPS access to the TIKORA Vision Edge Function.
- Local network permission for WS-Discovery multicast UDP 3702.
- A Vision workspace and a one-time owner/admin pairing code.

## Pair once

The API URL ends in /functions/v1/tikora-vision-gateway.

PowerShell:
    $env:TIKORA_VISION_GATEWAY_URL = "https://YOUR_PROJECT.supabase.co/functions/v1/tikora-vision-gateway"
    $env:TIKORA_VISION_PAIRING_CODE = "PASTE_THE_ONE_TIME_CODE"
    $env:TIKORA_VISION_GATEWAY_NAME = "Security Office"
    node .\agent.mjs --once
    Remove-Item Env:TIKORA_VISION_PAIRING_CODE

After pairing, the private key is saved under the user application-data directory. The code is not needed again. Do not copy or share gateway-identity.json; revoke and pair a replacement gateway if the identity is lost.

For a continuous process, set TIKORA_VISION_GATEWAY_URL and run node agent.mjs from a managed session. The default heartbeat and inventory interval is 60 seconds; TIKORA_VISION_INTERVAL_SECONDS can set 15 to 3600 seconds.

Optional TIKORA_VISION_SITE_NAME is a friendly site label only. Do not put addresses or passwords in it.

## Local security

The agent uses Node built-in Ed25519 and SHA-256. The private-key file is written with restrictive POSIX mode bits where supported and inherits the current user's application-data ACL on Windows. Production Windows rollout should additionally enforce a per-user NTFS ACL and run under a dedicated least-privilege account.

The agent sends metadata only. It does not upload camera credentials, RTSP URLs or video bytes.
