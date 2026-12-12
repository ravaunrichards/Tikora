# LIVE safety policy

`live-join-policy.ts` is the shared decision point for issuing a LIVE join token.

It denies non-active accounts, ended sessions, reciprocal blocks, disabled co-host/multi-guest roles, private or subscriber-only viewer access, and viewers who do not follow a follower-only host. Only host, co-host and multi-guest roles receive media publish permission. A moderator or viewer can subscribe but cannot publish.

The edge function performs the database lookups and passes verified facts into this pure policy. Never pass untrusted request-body claims as role, account status, follow status or block status.
