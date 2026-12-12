const EVENT_NAME = /^[a-z][a-z0-9]*(\.[a-z0-9_-]+)+$/;

export function createEvent({ id, name, occurredAt, actorId = null, aggregateId, data }) {
  if (typeof id !== "string" || !id) throw new TypeError("Event id is required.");
  if (!EVENT_NAME.test(name ?? "")) throw new TypeError("Event name must use dotted lowercase notation.");
  if (typeof aggregateId !== "string" || !aggregateId) throw new TypeError("Aggregate id is required.");
  const timestamp = occurredAt ?? new Date().toISOString();
  if (Number.isNaN(Date.parse(timestamp))) throw new TypeError("Event timestamp must be ISO-8601.");
  return Object.freeze({
    id, name, occurredAt: timestamp, actorId, aggregateId,
    data: structuredClone(data ?? {}),
  });
}
