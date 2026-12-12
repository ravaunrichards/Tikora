/**
 * Adapter contracts. Implementations must enforce tenant/user scoping and
 * database constraints; callers must never rely on client-supplied ownership.
 */
export const repositoryMethods = Object.freeze({
  profiles: ["findAccountStatus"],
  liveSessions: ["findById", "findActiveByHost", "create", "finish"],
  participants: ["findMembership", "listActiveBySession", "markSessionLeft"],
  idempotency: ["claim", "complete", "release"],
});

export function assertRepositoryAdapter(adapter, name) {
  const methods = repositoryMethods[name];
  if (!methods) throw new TypeError(`Unknown repository contract: ${name}`);
  for (const method of methods) {
    if (typeof adapter?.[method] !== "function") {
      throw new TypeError(`${name} repository must implement ${method}()`);
    }
  }
  return adapter;
}
