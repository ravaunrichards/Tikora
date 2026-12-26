import { useEffect, useState } from 'react'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import type { SupabaseClient } from '@supabase/supabase-js'

type Settings = { primary_merchant: string; backup_merchant: string; custom_merchant_name?: string | null; checkout_behavior: 'customer' | 'default_with_alternatives' }
type Provider = { provider_id: string; enabled: boolean; activation_status: string; credentials_configured: boolean; last_test_status: string; last_test_at: string | null; verified_at: string | null }
type DirectoryMerchant = { id: string; name: string; category: string; region: string; note: string }

// Directory entries are discovery/catalog records only. They do not create provider
// integrations, credentials, activation records, or checkout methods.
const merchantDirectory: DirectoryMerchant[] = [
  { id: 'paypal', name: 'PayPal', category: 'Jamaican & Caribbean Payment Providers', region: 'Global; country eligibility applies', note: 'Existing Tikora integration; live verification required.' },
  { id: 'wipay', name: 'WiPay', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica & Caribbean', note: 'Existing provider record; preserve current integration and verification.' },
  { id: 'fac', name: 'First Atlantic Commerce (FAC)', category: 'Jamaican & Caribbean Payment Providers', region: 'Caribbean markets', note: 'Often supplied through a local acquiring bank; confirm current Powertranz migration/product route.' },
  { id: 'powertranz', name: 'PowerTranz', category: 'Jamaican & Caribbean Payment Providers', region: 'Caribbean markets', note: 'Merchant onboarding, acquiring-bank relationship and API approval required.' },
  { id: 'fygaro', name: 'Fygaro', category: 'Jamaican & Caribbean Payment Providers', region: 'Caribbean markets', note: 'Confirm Jamaica onboarding, settlement and digital-goods approval.' },
  { id: 'ezeepayments', name: 'EzeePayments', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica / Caribbean', note: 'Jamaica-focused option; confirm current merchant terms and integration access.' },
  { id: 'handypay', name: 'HandyPay', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica / Caribbean', note: 'Confirm current merchant availability and API capabilities.' },
  { id: 'amber-pay', name: 'Amber Pay', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Confirm acquiring bank, underwriting and technical integration.' },
  { id: 'vendapay', name: 'VendaPay', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica / Caribbean', note: 'Confirm provider availability, settlement and API requirements.' },
  { id: 'lynk', name: 'Lynk', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Local wallet/payment option; confirm merchant checkout/API access.' },
  { id: 'inkress', name: 'Inkress', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Listed options include WiPay, Lynk and bank transfer; check current provider support.' },
  { id: 'ncb-jamaica', name: 'NCB Jamaica', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Bank merchant onboarding and supported gateway route required.' },
  { id: 'scotiabank-jamaica', name: 'Scotiabank Jamaica', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Bank merchant-account eligibility and gateway integration required.' },
  { id: 'jmmb', name: 'JMMB', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Merchant agreement and gateway/API access required.' },
  { id: 'first-global-bank', name: 'First Global Bank', category: 'Jamaican & Caribbean Payment Providers', region: 'Jamaica', note: 'Bank merchant account and gateway onboarding required.' },
  { id: 'cibc-caribbean', name: 'CIBC Caribbean', category: 'Jamaican & Caribbean Payment Providers', region: 'Caribbean markets', note: 'Eligible merchant relationship and gateway approval required.' },
  { id: 'stripe', name: 'Stripe', category: 'International Payment Processors', region: 'Supported countries only', note: 'Jamaica-based business onboarding is not generally supported; verify entity eligibility.' },
  { id: 'adyen', name: 'Adyen', category: 'International Payment Processors', region: 'Selected countries / enterprise', note: 'Enterprise underwriting and supported-country approval required.' },
  { id: 'checkout-com', name: 'Checkout.com', category: 'International Payment Processors', region: 'Selected countries / enterprise', note: 'Confirm Jamaica merchant eligibility and product approval.' },
  { id: 'braintree', name: 'Braintree', category: 'International Payment Processors', region: 'Supported countries only', note: 'Confirm merchant-country eligibility and PayPal/Braintree product access.' },
  { id: 'worldpay', name: 'Worldpay', category: 'International Payment Processors', region: 'Supported acquiring regions', note: 'Confirm local acquiring, underwriting and API access.' },
  { id: 'authorize-net', name: 'Authorize.Net', category: 'International Payment Processors', region: 'Supported acquiring regions', note: 'Requires supported merchant account and acquiring bank.' },
  { id: 'cybersource', name: 'Cybersource', category: 'International Payment Processors', region: 'Supported markets', note: 'Requires acquiring bank and merchant approval.' },
  { id: 'fiserv', name: 'Fiserv', category: 'International Payment Processors', region: 'Regional acquiring varies', note: 'Confirm local acquiring route and supported integration product.' },
  { id: 'nuvei', name: 'Nuvei', category: 'International Payment Processors', region: 'Selected countries / enterprise', note: 'Confirm Jamaica coverage and restricted-business approval.' },
  { id: 'airwallex', name: 'Airwallex', category: 'International Payment Processors', region: 'Supported countries', note: 'Confirm Jamaica merchant onboarding.' },
  { id: 'bluesnap', name: 'BlueSnap', category: 'International Payment Processors', region: 'Country and product eligibility', note: 'Confirm seller-country and stored-value approval.' },
  { id: 'worldline', name: 'Worldline', category: 'International Payment Processors', region: 'Regional availability varies', note: 'Confirm local acquiring and gateway product.' },
  { id: 'trust-payments', name: 'Trust Payments', category: 'International Payment Processors', region: 'Selected markets', note: 'Confirm country coverage, merchant underwriting and gateway availability.' },
  { id: 'nmi', name: 'NMI', category: 'International Payment Processors', region: 'Through supported acquirers', note: 'Requires merchant account and gateway setup.' },
  { id: 'dlocal', name: 'dLocal', category: 'International Payment Processors', region: 'Selected markets', note: 'Confirm Jamaica collection support.' },
  { id: 'unlimit', name: 'Unlimit', category: 'International Payment Processors', region: 'Country and product eligibility', note: 'Confirm Jamaica onboarding, settlement and product eligibility.' },
  { id: 'mastercard-payment-gateway-services', name: 'Mastercard Payment Gateway Services', category: 'International Payment Processors', region: 'Supported acquiring markets', note: 'Requires supported acquirer and merchant approval.' },
  { id: 'apple-pay', name: 'Apple Pay', category: 'Digital Wallets', region: 'Supported issuer and processor markets', note: 'Requires a supported acquirer/PSP and device/region eligibility.' },
  { id: 'google-pay', name: 'Google Pay', category: 'Digital Wallets', region: 'Supported issuer and processor markets', note: 'Requires a supported acquirer/PSP and device/region eligibility.' },
  { id: 'samsung-wallet', name: 'Samsung Wallet', category: 'Digital Wallets', region: 'Supported issuer and processor markets', note: 'Device, issuer, country and processor support required.' },
  { id: 'venmo', name: 'Venmo', category: 'Digital Wallets', region: 'United States focused', note: 'Confirm merchant eligibility and checkout integration.' },
  { id: 'cash-app-pay', name: 'Cash App Pay', category: 'Digital Wallets', region: 'United States focused', note: 'Confirm supported merchant country and processor.' },
  { id: 'skrill', name: 'Skrill', category: 'Digital Wallets', region: 'Country-specific availability', note: 'Confirm merchant acquiring and coin top-up acceptance.' },
  { id: 'neteller', name: 'Neteller', category: 'Digital Wallets', region: 'Country-specific availability', note: 'Confirm merchant acquiring and coin top-up acceptance.' },
  { id: 'paysafe', name: 'Paysafe', category: 'Digital Wallets', region: 'Country and product eligibility', note: 'Specific product and country coverage vary.' },
  { id: 'payoneer', name: 'Payoneer', category: 'Digital Wallets', region: 'Country and product eligibility', note: 'Primarily business payments; confirm checkout acceptance for this use case.' },
  { id: 'paysend', name: 'Paysend', category: 'Digital Wallets', region: 'Country-specific', note: 'Primarily remittance/card transfer; not necessarily checkout acquiring.' },
  { id: 'revolut', name: 'Revolut', category: 'Digital Wallets', region: 'Supported countries', note: 'Wallet/business product and merchant acceptance vary by country.' },
  { id: 'wise', name: 'Wise', category: 'Digital Wallets', region: 'Country-specific', note: 'Business account and transfers; not a general-purpose card checkout gateway.' },
  { id: 'alipay', name: 'Alipay', category: 'Digital Wallets', region: 'Supported markets', note: 'Requires supported acquirer and merchant integration.' },
  { id: 'wechat-pay', name: 'WeChat Pay', category: 'Digital Wallets', region: 'Supported markets', note: 'Requires supported acquirer and merchant integration.' },
  { id: 'amazon-pay', name: 'Amazon Pay', category: 'Digital Wallets', region: 'Selected countries', note: 'Seller-country and product eligibility apply.' },
  { id: 'click-to-pay', name: 'Click to Pay', category: 'Digital Wallets', region: 'Supported card networks and issuers', note: 'Network tokenized checkout; requires supported processor/acquirer.' },
  { id: 'klarna', name: 'Klarna', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Consumer finance, country and merchant approval required.' },
  { id: 'afterpay', name: 'Afterpay / Clearpay', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Country and product approval required.' },
  { id: 'affirm', name: 'Affirm', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Country and product approval required.' },
  { id: 'zip', name: 'Zip', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Country, underwriting and merchant approval required.' },
  { id: 'sezzle', name: 'Sezzle', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Country and merchant approval required.' },
  { id: 'paypal-pay-later', name: 'PayPal Pay Later', category: 'Buy Now, Pay Later (BNPL)', region: 'Supported PayPal markets', note: 'Requires eligible PayPal merchant account and country/product availability.' },
  { id: 'splitit', name: 'Splitit', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected countries', note: 'Card issuer, country and merchant eligibility apply.' },
  { id: 'scalapay', name: 'Scalapay', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected European markets', note: 'Country and merchant approval required.' },
  { id: 'tabby', name: 'Tabby', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected MENA markets', note: 'Country and merchant approval required.' },
  { id: 'tamara', name: 'Tamara', category: 'Buy Now, Pay Later (BNPL)', region: 'Selected MENA markets', note: 'Country and merchant approval required.' },
  { id: 'paddle', name: 'Paddle', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Product approval required; stored value and wallet top-ups may be restricted.' },
  { id: 'fastspring', name: 'FastSpring', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm Jamaica onboarding and product-category approval.' },
  { id: 'gumroad', name: 'Gumroad', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm payout eligibility and whether Tikora coin top-ups are permitted.' },
  { id: 'dodo', name: 'Dodo Payments', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm Jamaica seller onboarding and virtual-coin/stored-value policy.' },
  { id: 'polar', name: 'Polar', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm supported merchant countries and digital product policy.' },
  { id: 'lemon-squeezy', name: 'Lemon Squeezy', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm seller eligibility and permitted product categories.' },
  { id: '2checkout', name: '2Checkout (Verifone)', category: 'Digital Products & Subscriptions', region: 'Country and product eligibility', note: 'Confirm digital-goods, stored-value and coin top-up policy.' },
  { id: 'recurly', name: 'Recurly', category: 'Digital Products & Subscriptions', region: 'Supported markets', note: 'Subscription billing platform; requires connected payment gateway.' },
  { id: 'chargebee', name: 'Chargebee', category: 'Digital Products & Subscriptions', region: 'Supported markets', note: 'Subscription billing platform; requires connected payment gateway.' },
  { id: 'zuora', name: 'Zuora', category: 'Digital Products & Subscriptions', region: 'Supported markets', note: 'Subscription billing platform; requires connected payment gateway.' },
  { id: 'plaid', name: 'Plaid', category: 'Bank Transfers & Open Banking', region: 'Supported financial institutions and markets', note: 'Connectivity/data layer; payment initiation depends on product and country.' },
  { id: 'truelayer', name: 'TrueLayer', category: 'Bank Transfers & Open Banking', region: 'Supported markets', note: 'Open-banking payment initiation availability is country-specific.' },
  { id: 'tink', name: 'Tink', category: 'Bank Transfers & Open Banking', region: 'Supported markets', note: 'Open-banking connectivity; payment initiation eligibility varies.' },
  { id: 'gocardless', name: 'GoCardless', category: 'Bank Transfers & Open Banking', region: 'Supported markets', note: 'Direct-debit collection; verify Jamaica availability.' },
  { id: 'trustly', name: 'Trustly', category: 'Bank Transfers & Open Banking', region: 'Supported markets', note: 'Bank payment coverage depends on country and participating banks.' },
  { id: 'volt', name: 'Volt', category: 'Bank Transfers & Open Banking', region: 'Selected markets', note: 'Confirm current operating coverage and payment product.' },
  { id: 'nuapay', name: 'Nuapay', category: 'Bank Transfers & Open Banking', region: 'Supported markets', note: 'Direct debit and account-to-account services; country eligibility applies.' },
  { id: 'dwolla', name: 'Dwolla', category: 'Bank Transfers & Open Banking', region: 'United States focused', note: 'ACH payment platform; US account eligibility required.' },
  { id: 'ach-payments', name: 'ACH Payments', category: 'Bank Transfers & Open Banking', region: 'United States', note: 'Bank-transfer rail, not a standalone processor.' },
  { id: 'sepa-direct-debit', name: 'SEPA Direct Debit', category: 'Bank Transfers & Open Banking', region: 'SEPA region', note: 'Bank-transfer scheme, not a standalone processor.' },
  { id: 'faster-payments', name: 'Faster Payments', category: 'Bank Transfers & Open Banking', region: 'United Kingdom', note: 'UK bank-transfer rail, not a standalone processor.' },
  { id: 'swift-transfers', name: 'SWIFT Transfers', category: 'Bank Transfers & Open Banking', region: 'International', note: 'International bank-transfer network; bank fees and processing times apply.' },
  { id: 'visa', name: 'Visa', category: 'Card Networks', region: 'Global; issuer and acquirer coverage varies', note: 'Card network; processing requires an acquiring bank or processor.' },
  { id: 'mastercard', name: 'Mastercard', category: 'Card Networks', region: 'Global; issuer and acquirer coverage varies', note: 'Card network; processing requires an acquiring bank or processor.' },
  { id: 'american-express', name: 'American Express', category: 'Card Networks', region: 'Supported markets', note: 'Card network; merchant acceptance requires acquiring agreement.' },
  { id: 'discover', name: 'Discover', category: 'Card Networks', region: 'Supported markets', note: 'Card network; merchant acceptance requires acquiring agreement.' },
  { id: 'diners-club', name: 'Diners Club International', category: 'Card Networks', region: 'Supported markets', note: 'Card network; merchant acceptance requires acquiring agreement.' },
  { id: 'unionpay', name: 'UnionPay', category: 'Card Networks', region: 'Supported markets', note: 'Card network; merchant acceptance requires acquiring agreement.' },
  { id: 'jcb', name: 'JCB', category: 'Card Networks', region: 'Supported markets', note: 'Card network; merchant acceptance requires acquiring agreement.' },
  { id: 'maestro', name: 'Maestro', category: 'Card Networks', region: 'Issuer and market dependent', note: 'Debit card brand/network; acceptance depends on processor and issuer.' },
  { id: 'visa-electron', name: 'Visa Electron', category: 'Card Networks', region: 'Issuer and market dependent', note: 'Debit card brand; acceptance depends on issuer and processor.' },
  { id: 'm-pesa', name: 'M-Pesa', category: 'Mobile Money & Regional Payments', region: 'Selected African markets', note: 'Mobile-money coverage and merchant API depend on country.' },
  { id: 'mtn-mobile-money', name: 'MTN Mobile Money', category: 'Mobile Money & Regional Payments', region: 'Selected African markets', note: 'Mobile-money coverage and merchant API depend on country.' },
  { id: 'airtel-money', name: 'Airtel Money', category: 'Mobile Money & Regional Payments', region: 'Selected African and Asian markets', note: 'Mobile-money coverage and merchant API depend on country.' },
  { id: 'orange-money', name: 'Orange Money', category: 'Mobile Money & Regional Payments', region: 'Selected African and other markets', note: 'Mobile-money coverage and merchant API depend on country.' },
  { id: 'gcash', name: 'GCash', category: 'Mobile Money & Regional Payments', region: 'Philippines', note: 'Merchant onboarding and API access required.' },
  { id: 'maya', name: 'Maya', category: 'Mobile Money & Regional Payments', region: 'Philippines', note: 'Formerly PayMaya; one consolidated entry. Merchant onboarding and API access required.' },
  { id: 'grabpay', name: 'GrabPay', category: 'Mobile Money & Regional Payments', region: 'Selected Southeast Asian markets', note: 'Merchant onboarding and country availability required.' },
  { id: 'dana', name: 'Dana', category: 'Mobile Money & Regional Payments', region: 'Indonesia', note: 'Merchant onboarding and API access required.' },
  { id: 'ovo', name: 'OVO', category: 'Mobile Money & Regional Payments', region: 'Indonesia', note: 'Merchant onboarding and API access required.' },
  { id: 'touch-n-go-ewallet', name: 'Touch \'n Go eWallet', category: 'Mobile Money & Regional Payments', region: 'Malaysia', note: 'Merchant onboarding and API access required.' },
  { id: 'promptpay', name: 'PromptPay', category: 'Mobile Money & Regional Payments', region: 'Thailand', note: 'Thai payment rail; bank/processor integration required.' },
  { id: 'pix', name: 'PIX', category: 'Mobile Money & Regional Payments', region: 'Brazil', note: 'Brazilian instant-payment rail; local participant access required.' },
  { id: 'mercado-pago', name: 'Mercado Pago', category: 'Mobile Money & Regional Payments', region: 'Latin America', note: 'Not a Jamaica domestic acquiring default.' },
  { id: 'nequi', name: 'Nequi', category: 'Mobile Money & Regional Payments', region: 'Colombia', note: 'Merchant integration and local eligibility required.' },
  { id: 'yape', name: 'Yape', category: 'Mobile Money & Regional Payments', region: 'Peru', note: 'Merchant integration and local eligibility required.' },
  { id: 'zelle', name: 'Zelle', category: 'Mobile Money & Regional Payments', region: 'United States', note: 'Bank-linked person-to-person network; not a general merchant checkout gateway.' },
  { id: 'coinbase-commerce', name: 'Coinbase Commerce', category: 'Cryptocurrency Payment Processors', region: 'Supported countries', note: 'Merchant eligibility, asset support and compliance checks required.' },
  { id: 'bitpay', name: 'BitPay', category: 'Cryptocurrency Payment Processors', region: 'Supported countries', note: 'Merchant onboarding, supported assets and compliance approval required.' },
  { id: 'coingate', name: 'CoinGate', category: 'Cryptocurrency Payment Processors', region: 'Supported countries', note: 'Merchant onboarding and supported-asset eligibility required.' },
  { id: 'nowpayments', name: 'NOWPayments', category: 'Cryptocurrency Payment Processors', region: 'Country and asset eligibility', note: 'Confirm merchant compliance, settlement and asset availability.' },
  { id: 'coinspaid', name: 'CoinsPaid', category: 'Cryptocurrency Payment Processors', region: 'Country and asset eligibility', note: 'Confirm licensing, merchant onboarding and supported assets.' },
  { id: 'crypto-com-pay', name: 'Crypto.com Pay', category: 'Cryptocurrency Payment Processors', region: 'Supported markets', note: 'Merchant onboarding and supported-asset eligibility required.' },
  { id: 'binance-pay', name: 'Binance Pay', category: 'Cryptocurrency Payment Processors', region: 'Supported markets', note: 'Merchant access, jurisdiction and compliance eligibility required.' },
  { id: 'triple-a', name: 'Triple-A', category: 'Cryptocurrency Payment Processors', region: 'Supported countries', note: 'Confirm country coverage, licensing and settlement options.' },
  { id: 'coinpayments', name: 'CoinPayments', category: 'Cryptocurrency Payment Processors', region: 'Country and asset eligibility', note: 'Confirm merchant onboarding, settlement and supported assets.' },
  { id: 'confirmo', name: 'Confirmo', category: 'Cryptocurrency Payment Processors', region: 'Country and asset eligibility', note: 'Confirm merchant onboarding, licensing and supported assets.' },
  { id: 'wipay', name: 'WiPay Jamaica', category: 'Caribbean payment gateways', region: 'Jamaica & Caribbean markets', note: 'Existing provider record; integration and verification remain pending.' },
  { id: 'powertranz', name: 'Powertranz (formerly First Atlantic Commerce)', category: 'Caribbean payment gateways', region: 'Caribbean markets', note: 'Potential regional gateway; merchant onboarding and API approval required.' },
  { id: 'amberpay', name: 'AmberPay', category: 'Caribbean payment gateways', region: 'Jamaica', note: 'Confirm acquiring bank, underwriting and technical integration.' },
  { id: 'scotiabank-ecom', name: 'Scotiabank eCom+', category: 'Caribbean bank gateways', region: 'Jamaica / Caribbean', note: 'Bank merchant-account eligibility and gateway integration required.' },
  { id: 'cibc-1stpay', name: 'CIBC Caribbean 1stPay', category: 'Caribbean bank gateways', region: 'CIBC Caribbean markets', note: 'Requires eligible CIBC merchant relationship and gateway approval.' },
  { id: 'square', name: 'Square', category: 'Global payment platforms', region: 'Supported countries only', note: 'Country-limited merchant onboarding; Jamaica availability must be confirmed.' },
  { id: 'rapyd', name: 'Rapyd', category: 'Global payment platforms', region: 'Country and product eligibility applies', note: 'Confirm Jamaica collection and settlement support.' },
  { id: 'flutterwave', name: 'Flutterwave', category: 'Regional payment platforms', region: 'Supported African and selected markets', note: 'Jamaica support is not assumed; verify country availability.' },
  { id: 'ncb', name: 'NCB Merchant Services / Powertranz', category: 'Jamaican acquiring & gateway', region: 'Jamaica', note: 'Merchant onboarding and Powertranz/API approval required.' },
  { id: 'jmmbecom', name: 'JMMB Bank e-Commerce', category: 'Jamaican bank acquiring', region: 'Jamaica', note: 'Merchant agreement and gateway/API access required.' },
  { id: 'firstglobal', name: 'First Global Bank / Powertranz', category: 'Jamaican acquiring & gateway', region: 'Jamaica', note: 'Bank merchant account and gateway onboarding required.' },
  { id: 'lasco-biz', name: 'LASCO Biz', category: 'Jamaican payment collection', region: 'Jamaica', note: 'Confirm supported online checkout/API and product category.' },
  { id: 'caribpay', name: 'CaribPay', category: 'Caribbean gateway integration', region: 'Jamaica / Caribbean', note: 'Third-party integration to Powertranz; merchant account required.' },
  { id: 'bluegate', name: 'BlueGate', category: 'Caribbean gateway integration', region: 'Jamaica', note: 'Third-party Powertranz integration; check supported platform and account.' },
  { id: 'verifone-2checkout', name: 'Verifone 2Checkout', category: 'Global checkout / merchant services', region: 'Country and product eligibility', note: 'Stored-value and virtual coin top-ups require explicit approval.' },
  { id: 'global-payments', name: 'Global Payments', category: 'Global acquiring', region: 'Regional availability varies', note: 'Confirm Jamaican acquiring and e-commerce gateway.' },
  { id: 'cybersource', name: 'Visa Cybersource', category: 'Global gateway and fraud tools', region: 'Supported markets', note: 'Requires acquiring bank and merchant approval.' },
  { id: 'elavon', name: 'Elavon', category: 'Acquiring and gateway', region: 'Selected markets', note: 'Confirm Jamaica merchant availability.' },
  { id: 'shift4', name: 'Shift4', category: 'Payment processing', region: 'Selected markets', note: 'Confirm merchant-country onboarding.' },
  { id: 'moneris', name: 'Moneris', category: 'Canadian payment processor', region: 'Primarily Canada', note: 'Not a default Jamaica option; requires eligible Canadian merchant.' },
  { id: 'helcim', name: 'Helcim', category: 'Merchant services', region: 'Supported countries', note: 'Confirm country availability.' },
  { id: 'stax', name: 'Stax', category: 'Merchant services', region: 'Supported countries', note: 'Confirm country availability.' },
  { id: 'finix', name: 'Finix', category: 'Payment infrastructure', region: 'Selected markets', note: 'Platform/marketplace underwriting required.' },
  { id: '2c2p', name: '2C2P', category: 'APAC payment platform', region: 'Asia-Pacific focus', note: 'Country and merchant approval required.' },
  { id: 'paystack', name: 'Paystack', category: 'Regional payment platform', region: 'Selected African markets', note: 'Jamaica not assumed supported.' },
  { id: 'ebanx', name: 'EBANX', category: 'Cross-border local payments', region: 'Selected markets', note: 'Confirm Jamaica coverage and product approval.' },
  { id: 'payu', name: 'PayU', category: 'Regional payment platform', region: 'Selected markets', note: 'Country-specific PayU entities; verify Jamaica.' },
  { id: 'razorpay', name: 'Razorpay', category: 'India-focused payment platform', region: 'Selected markets', note: 'India merchant eligibility generally required.' },
  { id: 'cashfree', name: 'Cashfree Payments', category: 'India-focused payment platform', region: 'Selected markets', note: 'India merchant eligibility generally required.' },
  { id: 'xendit', name: 'Xendit', category: 'Southeast Asia payments', region: 'Selected markets', note: 'Regional seller-country eligibility applies.' },
  { id: 'payfast', name: 'Payfast by Network', category: 'South African payment platform', region: 'South Africa', note: 'South African merchant eligibility applies.' },
  { id: 'iyzico', name: 'iyzico', category: 'Turkey payment platform', region: 'Turkey and supported markets', note: 'Country eligibility applies.' },
  { id: 'paytrail', name: 'Paytrail', category: 'Nordic payment platform', region: 'Finland / Nordics', note: 'Country eligibility applies.' },
  { id: 'mollie', name: 'Mollie', category: 'European payment platform', region: 'Supported European countries', note: 'Jamaica onboarding not assumed.' },
  { id: 'wise', name: 'Wise Business', category: 'Business account / transfers', region: 'Country-specific', note: 'Not a general-purpose card checkout gateway.' },
  { id: 'bank-transfer', name: 'Direct bank transfer', category: 'Bank transfer', region: 'Jamaican banks', note: 'Manual/automated reconciliation and proof-of-payment workflow required.' },
]

export default function PaymentMerchantAdmin() {
  const [settings, setSettings] = useState<Settings>({ primary_merchant: 'unselected', backup_merchant: 'none', custom_merchant_name: '', checkout_behavior: 'customer' })
  const [providers, setProviders] = useState<Provider[]>([])
  const [directorySearch, setDirectorySearch] = useState('')
  const [directoryCategory, setDirectoryCategory] = useState('all')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    if (!supabase) { setError('Supabase is not configured.'); setLoading(false); return }
    setLoading(true); setError('')
    // Payment tables were introduced after the checked-in generated Database type snapshot.
    // Use the standard unparameterized client here until types are regenerated from production schema.
    const paymentDb = supabase as unknown as SupabaseClient
    const [prefs, activation] = await Promise.all([
      paymentDb.from('payment_merchant_settings').select('primary_merchant, backup_merchant, custom_merchant_name, checkout_behavior').eq('id', true).maybeSingle(),
      paymentDb.from('payment_provider_activation').select('provider_id, enabled, activation_status, credentials_configured, last_test_status, last_test_at, verified_at').order('provider_id'),
    ])
    if (prefs.error || activation.error) setError(prefs.error?.message || activation.error?.message || 'Could not load payment settings.')
    if (prefs.data) setSettings(prefs.data as Settings)
    if (activation.data) setProviders(activation.data as Provider[])
    setLoading(false)
  }

  useEffect(() => { void load() }, [])

  async function save() {
    if (!supabase) return
    const paymentDb = supabase as unknown as SupabaseClient
    setSaving(true); setError(''); setNotice('')
    const { error: saveError } = await paymentDb.from('payment_merchant_settings').update({
      primary_merchant: settings.primary_merchant,
      backup_merchant: settings.backup_merchant,
      custom_merchant_name: settings.custom_merchant_name?.trim() || null,
      checkout_behavior: settings.checkout_behavior,
      updated_at: new Date().toISOString(),
    }).eq('id', true)
    if (saveError) setError(saveError.message)
    else setNotice('Merchant preferences saved. Checkout routing remains gated by provider verification.')
    setSaving(false)
    await load()
  }

  const statusText = (provider: Provider) => {
    if (provider.activation_status === 'verified' && provider.enabled && provider.credentials_configured && provider.last_test_status === 'passed') return 'Verified and enabled'
    if (!provider.credentials_configured) return 'Credentials not verified'
    if (provider.last_test_status !== 'passed') return 'Payment test not passed'
    return provider.activation_status.replaceAll('_', ' ')
  }

  const categories = [...new Set(merchantDirectory.map(merchant => merchant.category))]
  const merchantLabel = (id: string) => id === 'unselected' ? 'Not selected' : id === 'none' ? 'No secondary provider' : id === 'custom' ? (settings.custom_merchant_name?.trim() || 'Custom provider') : merchantDirectory.find(m => m.id === id)?.name || id
  const visibleMerchants = merchantDirectory.filter(merchant => {
    const query = directorySearch.trim().toLowerCase()
    const matchesQuery = !query || [merchant.name, merchant.region, merchant.category, merchant.note].some(value => value.toLowerCase().includes(query))
    return matchesQuery && (directoryCategory === 'all' || merchant.category === directoryCategory)
  })

  return <section className="admin-content payment-merchant-admin">
    <div className="admin-section-title"><div><h2><TikoraIcon3D name="payment-gateway" size={24} /> Payment merchants</h2><p>Choose merchant preferences and inspect provider activation evidence.</p></div></div>
    {error && <div className="admin-alert error" role="alert">{error}</div>}
    {notice && <div className="admin-alert success" role="status">{notice}</div>}
    {loading ? <div className="admin-loading">Loading payment configuration…</div> : <>
      <div className="wallet-admin-panel">
        <h3>Default merchant preferences</h3>
        <p>You control the primary and secondary preference. A customer-choice option and a custom provider entry are also available. Selecting a provider here does not integrate, activate or route payments until its adapter, credentials, compliance approval and end-to-end tests are complete.</p>
        <div className="wallet-admin-form">
          <label>Primary merchant<select value={settings.primary_merchant} onChange={e => setSettings(s => ({ ...s, primary_merchant: e.target.value }))}><option value="unselected">Choose primary provider…</option>{merchantDirectory.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="custom">Custom provider…</option></select></label>
          <label>Secondary merchant<select value={settings.backup_merchant} onChange={e => setSettings(s => ({ ...s, backup_merchant: e.target.value }))}><option value="none">No secondary provider</option>{merchantDirectory.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}<option value="custom">Custom provider…</option></select></label>
          {(settings.primary_merchant === 'custom' || settings.backup_merchant === 'custom') && <label>Custom provider name<input maxLength={120} value={settings.custom_merchant_name || ''} onChange={e => setSettings(s => ({ ...s, custom_merchant_name: e.target.value }))} placeholder="Enter the provider name" required /></label>}
          <label>Checkout behaviour<select value={settings.checkout_behavior} onChange={e => setSettings(s => ({ ...s, checkout_behavior: e.target.value as Settings['checkout_behavior'] }))}><option value="customer">Customer chooses merchant</option><option value="default_with_alternatives">Default merchant with alternatives</option></select></label>
        </div>
        <div className="wallet-admin-actions"><button disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save merchant preferences'}</button><button className="secondary" disabled={saving} onClick={() => void load()}>Refresh status</button></div>
      </div>
      <div className="wallet-admin-panel">
        <h3>Merchant directory ({merchantDirectory.length})</h3>
        <p>Browse payment providers and payment rails organized by merchant category. Directory entries are discovery records, not connected payment methods. This is a broad provider/acquirer directory, not a claim that every listed company is a gateway or currently accepts Jamaican merchants. Entries are discovery records, not connected payment methods. Country eligibility, Jamaican settlement, API access, fees, chargebacks and approval for digital coin top-ups must be confirmed with each provider before integration.</p>
        <div className="wallet-admin-form">
          <label>Search merchants<input type="search" value={directorySearch} onChange={e => setDirectorySearch(e.target.value)} placeholder="Search name, region or category" /></label>
          <label>Category<select value={directoryCategory} onChange={e => setDirectoryCategory(e.target.value)}><option value="all">All categories</option>{categories.map(category => <option key={category} value={category}>{category}</option>)}</select></label>
        </div>
        {categories.filter(category => visibleMerchants.some(merchant => merchant.category === category)).map(category => <section className="wallet-admin-panel merchant-category-section" key={category}>
          <h4>{category} <small>({visibleMerchants.filter(merchant => merchant.category === category).length})</small></h4>
          <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Region / availability</th><th>Tikora status</th><th>Onboarding notes</th></tr></thead><tbody>
            {visibleMerchants.filter(merchant => merchant.category === category).map(merchant => <tr key={merchant.id}><td><strong>{merchant.name}</strong></td><td>{merchant.region}</td><td><span className="admin-status open">{providers.some(p => p.provider_id === merchant.id) ? 'Existing provider record — verify' : 'Directory only — not integrated'}</span></td><td>{merchant.note}</td></tr>)}
          </tbody></table></div>
        </section>)}
        {visibleMerchants.length === 0 && <p>No merchants match this search.</p>}
      </div>
      <div className="wallet-admin-panel">
        <h3>Provider activation checks</h3>
        <p>A provider is not available for customer checkout until its credentials are confirmed server-side, a real provider health check succeeds, and a complete test payment passes.</p>
        <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Merchant</th><th>Activation</th><th>Credentials</th><th>Last payment test</th><th>Verified</th></tr></thead><tbody>
          {providers.map(provider => <tr key={provider.provider_id}><td><strong>{merchantLabel(provider.provider_id)}</strong></td><td><span className={'admin-status ' + (provider.activation_status === 'verified' && provider.enabled && provider.last_test_status === 'passed' ? 'active' : 'open')}>{statusText(provider)}</span></td><td>{provider.credentials_configured ? 'Configured' : 'Not confirmed'}</td><td>{provider.last_test_status}{provider.last_test_at ? <small>{new Date(provider.last_test_at).toLocaleString()}</small> : null}</td><td>{provider.verified_at ? new Date(provider.verified_at).toLocaleString() : 'Not verified'}</td></tr>)}
        </tbody></table></div>
      </div>
      <div className="admin-note"><strong>Checkout separation and safety</strong><span>PayPal redirect checkout and PayPal direct card checkout remain separate methods. This settings screen does not change either flow. Only PayPal and WiPay currently have provider activation records; every other directory entry remains unintegrated until its adapter, credentials, webhook/signature verification and end-to-end test are delivered. Provider secrets must be stored in Supabase Edge Function secrets or Vault, never in browser storage or VITE_ variables. Adding a provider to the directory does not activate it or change the checkout integration.</span></div>
    </>}
  </section>
}
