# PayHarbor implementation readiness

## Current implementation

PayHarbor is the full-screen money-movement workspace inside the authenticated TIKORA application. It extends the existing money-movement and payment infrastructure; it is not a standalone bank or a second login.

The existing customer flow is retained:
- JMD, USD, GBP and EUR selection for the TIKORA settled-cash ledger view.
- PayPal cash-in through the existing create/capture/webhook workflow.
- TIKORA member-to-member transfers through the existing atomic, idempotent ledger RPC.
- PayPal payouts through the existing one-use owner authorization workflow.
- Existing merchant directory, Primary / Backup / Custom settings and provider activation evidence remain in their existing admin screens.

## Customer workspace additions

The PayHarbor workspace now provides:
- Overview of the authenticated user's settled cash balance, real account records and recent transfers.
- Accounts view backed by \`money_movement_accounts\` and the existing balance RPC. No synthetic account or balance is created for display.
- Transfers view that retains existing PayPal funding, internal cash-transfer and owner-authorized payout workflows.
- Statements view with search, status, currency and date filters; CSV export for the filtered statement and individual transfer receipts.
- Cards view that accurately displays issuer/vault dependencies rather than collecting or storing raw card details.
- Services view for bank transfers, bill payments, business treasury, lending, mortgages, insurance and investments, each clearly gated on an authorized provider.

The statement download is a customer export of TIKORA's transfer records. It is not represented as a bank-issued, tax-certified or institution-generated statement.

## Owner administration

The owner administration portal includes a separate PayHarbor Operations area. It is read-only and displays:
- Provider capability adapter availability.
- Capability activation status.
- Last test status.
- Verified capability counts.
- Provider activation records.
- Dependencies for future bank, card issuing, bill payment, lending, insurance and investment programmes.

Existing merchant settings and the PaymentMerchantAdmin workflow remain unchanged. This area does not directly edit provider credentials, transfer funds, issue cards or modify account balances.

## Ledger and security boundaries

- Cash balances continue to be derived from the existing append-only, double-entry ledger.
- Customer account and transfer reads are subject to existing authenticated-user RLS policies.
- Internal transfers continue to use the existing server-side RPC, eligibility checks, enabled capability gate and idempotency.
- PayPal cash-in and payout calls remain on their existing Edge Functions.
- Raw card PAN and CVV/CVC are not collected or persisted in this workspace.
- Provider-directory presence does not mean a provider is integrated, enabled or available in Jamaica.
- No new production database migration was applied in this implementation slice.

## External dependencies before banking launch

The following remain not active until a contract, jurisdictional authorization, provider credentials and end-to-end testing are complete:
- Deposit-taking / customer account programmes.
- Jamaican domestic and international bank transfers.
- Visa / Mastercard issuing and virtual / physical card programmes.
- PCI-compliant card token vault for saved external cards.
- Bill payment aggregator and biller settlement.
- Consumer and business lending, auto loans and mortgages.
- Insurance distribution and policy administration.
- Securities dealing, investment custody and capital-market access.

TIKORA must obtain legal and regulatory advice and confirm the applicable Bank of Jamaica, Financial Services Commission, data-protection, card-network and payment-security requirements before activating each product. A provider sandbox or directory listing is not a production authorization.

## Verification

The \`check:payharbor-foundation\` regression check verifies key customer flows, exports, authorization boundaries, owner capability read-only behaviour and the preservation of existing PayPal / ledger RPC call paths. CI and the full typecheck/build remain the release gates.
