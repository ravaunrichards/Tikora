/**
 * Queue provider interface. Production adapters must provide durable delivery,
 * visibility timeouts, retry/dead-letter policy and idempotent acknowledgements.
 */
export function assertQueueAdapter(queue) {
  for (const method of ["publish", "receive", "acknowledge", "retry"]) {
    if (typeof queue?.[method] !== "function") throw new TypeError(`Queue adapter must implement ${method}()`);
  }
  return queue;
}
