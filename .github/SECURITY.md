# TIKORA Security Policy

## Supported versions

Security fixes are applied to the actively maintained `main` branch. No released version is currently declared supported.

## Reporting a vulnerability

Do not publish exploit details, credentials, personal data, or an unpatched vulnerability in a public issue.

Use GitHub's private vulnerability reporting for this repository:
https://github.com/ravaunrichards/Tikora/security/advisories/new

Include the affected commit or version, impact, reproduction steps, and any safe proof of concept. Do not include real user data or production secrets.

## Response and disclosure

The maintainers will acknowledge reports as soon as reasonably possible, validate the issue, coordinate a fix, and agree on disclosure timing with the reporter. Do not test against systems or accounts you do not own or have explicit permission to assess.

## Secret handling

If a credential is exposed, revoke or rotate it immediately. Removing it from a later commit does not make an exposed secret safe. Keep service-role keys, LiveKit secrets, payment secrets, and signing keys in server-side secret stores only.
