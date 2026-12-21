import { handlePayPalWalletWebhook } from '../_shared/paypal-wallet-webhook.ts'

Deno.serve((request: Request) => handlePayPalWalletWebhook(request, 'sandbox'))
