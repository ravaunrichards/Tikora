# Contributing to TIKORA

## Before changing code

1. Read the root README and the relevant feature documentation.
2. Inspect the existing implementation and migrations before editing.
3. Preserve working behavior; prefer small, additive changes.
4. Never commit credentials, tokens, private keys, production data, or local environment files.
5. Do not mark a feature complete until its implementation, authorization, validation, tests, and operational requirements are addressed.

## Development checks

Run the checks relevant to your change:

```bash
npm install
npm run check
npm run check:migrations
npm run audit:placeholders
npm run typecheck:providers
npm run build
```

For web changes, also run:

```bash
npm --prefix apps/web install
npm --prefix apps/web run typecheck
npm --prefix apps/web run build
```

For provider integration changes:

```bash
npm --prefix packages/provider-integrations install
npm --prefix packages/provider-integrations run typecheck
npm --prefix packages/provider-integrations test
```

## Database changes

- Add a new, timestamped SQL migration; do not rewrite an already-applied migration.
- Include row-level security policies and least-privilege grants.
- Add or update migration checks for security-sensitive behavior.
- Test migrations in order against a clean PostgreSQL database.
- Never apply TIKORA migrations to another product's Supabase project.

## Pull requests

Use the pull request template. Explain the user-visible behavior, implementation boundaries, database/security impact, test evidence, configuration changes, and known limitations. Link related issues and include screenshots for meaningful UI changes.

## Review standard

A passing build is not proof of production readiness. External credentials, provider configuration, deployment, abuse controls, observability, and end-to-end behavior must be verified separately.
