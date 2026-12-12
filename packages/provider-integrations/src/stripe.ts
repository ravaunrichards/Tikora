import Stripe from "stripe";
import { config } from "./config.js";

export function createStripeClient(): Stripe {
  return new Stripe(config.stripe.secretKey());
}

export function verifyStripeWebhook(rawBody: string | Buffer, signature: string): Stripe.Event {
  return createStripeClient().webhooks.constructEvent(
    rawBody,
    signature,
    config.stripe.webhookSecret()
  );
}
