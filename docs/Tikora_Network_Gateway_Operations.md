# TIKORA Network — gateway operations

This document describes the current read-only gateway release and its administrative safety boundary.

## Authentication and membership

The integrated Network feature uses the user's existing TIKORA Supabase session. The browser sends the user access token to `tikora-network-api` and a public publishable/anon project key. It never receives a Supabase service-role or secret key.

Workspace role lookups are scoped to the verified user's UUID and are performed through the caller's bearer token. The database membership table has row-level security. The UI shows gateway revocation controls only to active workspace owners and admins; the database RPC independently enforces this rule.

## Gateway pairing

1. A workspace owner, admin or operator requests a pairing code.
2. The code is random, single-use and expires after five minutes. Only its SHA-256 hash is stored in the pairing-session table.
3. The gateway agent generates an Ed25519 key pair locally. The private key stays on the gateway computer.
4. The gateway proves possession of the private key by signing the server's one-time challenge.
5. Only then does the gateway become active and receive permission to submit signed read-only heartbeats and host telemetry.

Cloud sync is disabled by default. Enabling it sends only gateway identity/heartbeat and the supported host-level snapshot. It does not provide router administration, LAN scanning, packet capture or remote shell.

## Gateway revocation

Endpoint:

`POST /v1/workspaces/{workspace_id}/gateways/{gateway_id}/revoke`

Request body:

```json
{ "reason": "Retired gateway" }
```

The request requires the user's existing TIKORA bearer token and a JSON body. Only a workspace owner or admin may revoke a gateway. The server calls the `tikora_network_revoke_gateway` database function through the caller's authenticated PostgREST session; the browser receives no direct table-write privilege.

The RPC:
- Locks the gateway row before checking/updating its state.
- Changes its status to `revoked` and stamps `revoked_at`.
- Writes a `gateway.revoked` audit event containing the previous status and optional reason.
- Is idempotent: subsequent calls return `already_revoked` and do not add duplicate audit events.
- Does not delete the gateway, telemetry, or historical audit data.
- Does not reactivate a revoked gateway.

A revoked gateway's subsequent signed heartbeat or telemetry requests are rejected by the gateway data-plane function.

The corresponding migration is `226_Tikora_Network_Gateway_Revocation.sql`. It must pass the normal migration, pgTAP, Edge Function and application CI gates before production release.

## Current operational scope

The agent reports the host computer's operating system, architecture, uptime, load, memory, and local interface counters where the OS supports them. This is host-level telemetry, not router WAN throughput or a complete inventory of every device behind the router.

Actual router/modem management, Wi-Fi and hotspot administration, VLAN/firewall/DHCP/DNS/routing changes, remote control, configuration jobs and rollback are not enabled in this release. Do not represent inactive controls as operating network services.
