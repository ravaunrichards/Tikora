# TIKORA Administrator

Standalone static portal for the TIKORA platform owner and explicitly admitted organization staff.

## Render static-site configuration

- Root directory: `administrator-portal`
- Build command: `npm install --no-package-lock --no-audit --no-fund && npm run build`
- Publish directory: `dist`
- Runtime configuration:
  - `VITE_SUPABASE_URL`: the existing TIKORA Supabase project URL
  - `VITE_SUPABASE_PUBLISHABLE_KEY`: the existing browser-safe Supabase publishable key

Never configure a service-role key in this static site.

The portal relies on server-side RPC authorization and forced RLS. UI checks are supplementary only. The immutable owner account is fixed in the database migration; all other accounts need an active organization membership and explicit allowlisted permissions.

## Modular feature architecture

The portal uses public feature boundaries under `src/modules/`: finance and payment operations, shared TIKORA identity integration, platform operations, trust and safety, and the application shell. The import and dependency contracts are validated by `npm run check:modular-architecture`, which runs automatically before production builds. Existing panel implementations, server-side Supabase authorization, RLS and deployment settings remain in their current locations.
