/**
 * Webhook handlers must verify the provider signature against the raw request
 * body before claiming an event. This helper only defines the event identity;
 * persistence and atomic uniqueness belong to a durable database adapter.
 */
export function webhookEventKey(provider, eventId) {
  if (typeof provider !== "string" || !/^[a-z0-9_-]{2,40}$/i.test(provider)) throw new TypeError("Webhook provider is invalid.");
  if (typeof eventId !== "string" || !eventId || eventId.length > 255) throw new TypeError("Webhook event id is invalid.");
  return `${provider}:${eventId}`;
}
