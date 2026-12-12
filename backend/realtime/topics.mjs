const TOPIC_PATTERN = /^(live|conversation|user):[0-9a-f-]{36}$/i;

export function isAllowedRealtimeTopic(topic) {
  return typeof topic === "string" && TOPIC_PATTERN.test(topic);
}

export function realtimeTopic(kind, id) {
  if (!["live", "conversation", "user"].includes(kind)) throw new TypeError("Unsupported realtime topic kind.");
  if (typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) throw new TypeError("Topic id must be a UUID.");
  return `${kind}:${id}`;
}
