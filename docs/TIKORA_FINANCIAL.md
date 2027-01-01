# TIKORA Financial — Product Hub and Partner Integration Boundaries

## Product direction

TIKORA Financial is the customer-facing financial-services umbrella. It combines TIKORA-operated services where legally authorized with external products delivered by licensed banking, payment, insurance, lending and investment partners.

The existing cash ledger, internal transfer RPCs, PayPal cash-in/payout controls, WiPay checkout, Merchant & Payments configuration and owner operations are retained. This increment adds a customer product-discovery hub and a consent-based customer-interest CRM; it does not replace existing checkout or wallet logic.

## Customer experience added

- Financial Hub as the default tab in the existing full-screen money movement workspace.
- Payments: Send & Receive, Tap to Pay, bill payments and Jamaican prepaid mobile top-up.
- Insurance: motor insurance and proposed accident medical coverage.
- Savings and investment discovery, including the requested JMD $1,500 target minimum.
- Personal, auto and mortgage lending; secured/unsecured loan discovery; credit-card discovery.
- Savings/chequing account and physical/digital debit/credit card discovery.
- TIKORA Rewards, Refer & Earn and Loyalty product discovery.
- Navigation to the Marketplace Shopping Destination, account settings and FAQs.
- “I'm Interested” intake for partner-dependent products.

## Customer-interest data

Migration 254_Tikora_Financial_Hub_And_Interest_Leads.sql adds:
- A product catalogue with explicit planned, partner_required, awaiting_approval, available and suspended states.
- A customer-interest lead table with consent, minimum contact fields, product identity and administrator workflow status.
- RLS limiting customer reads to their own enquiries and administrator reads/updates to authorized TIKORA administrators.
- A status/assignment/notes audit event table, with lead inserts published to Supabase Realtime for the administrator queue.
- A partial unique index preventing multiple open enquiries by the same customer for the same product.

The initial interest form does not collect TRN, bank credentials, card numbers, CVV/CVC, medical records or identity documents. Those data must only be collected through approved, secure application flows when a provider requires them.

## Marketplace Shopping Destination

The separate ravaunrichards/MarketPlace repository adds a curated directory of official external website links across international shopping, fashion, finance-market information, gift cards, event tickets, travel, groceries and courier services. Marketplace PR #4 (Shopping Destination) and PR #5 (TIKORA embedded-route/shared-session compatibility) have both been merged. The TIKORA branch gitlink now points to verified Marketplace commit bda948951dd7e58c6892be531207f46a9629a729. External orders, payments, shipping, customs, refunds and merchant terms remain with the external provider.

## Provider and regulatory gates

The product catalogue is not a claim that these services are currently active. The following require real providers, contracts, credentials, regulatory approvals and end-to-end tests before activation:

- Tap to Pay: certified payment acceptance provider, supported device and acquiring/terminal approval.
- Bill pay and mobile top-up: Jamaican biller/mobile-recharge aggregator and production API credentials.
- Motor and accident medical insurance: authorized insurer/broker, written product terms, premiums, exclusions, underwriting and claims process.
- Savings and chequing: licensed deposit-taking institution and approved account-opening/deposit integrations.
- Investments: authorized securities/investment provider, product approvals, custody and risk disclosures.
- Loans and credit cards: authorized lender/issuer, underwriting, affordability and servicing integrations.
- Physical/digital cards: approved issuer/card programme and PCI-compliant tokenization/vault integration.
- Rewards and referrals: published point values, eligibility milestones, redemption catalogue and anti-fraud rules.

The JMD $1,500 savings/investment minimum and the proposed accident medical coverage requirements are target product requirements only. They must not be advertised as live provider terms until confirmed in writing.

## Release notes

This feature branch does not apply production database migrations or deploy production services. Production migration history must first be reconciled: the live Supabase migration history currently reports through version 251, while source control contains versions 252 and 253 before the new 254 migration. Do not apply 254 out of sequence or bypass the existing migration bridge.
