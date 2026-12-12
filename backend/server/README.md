# Backend runtime boundary

Supabase Edge Functions are the authoritative deployed request runtime for TIKORA today. This directory intentionally does not introduce a second HTTP server or bypass Supabase Auth and Row Level Security.

New server capabilities should be added as Edge Functions or as shared modules imported by those functions. A separate long-running server should be introduced only when a concrete workload requires it and must have its own deployment, health checks, authentication, secrets, observability and incident ownership.

Health/readiness endpoints must not disclose environment variables, credentials, internal hostnames or raw dependency errors.
