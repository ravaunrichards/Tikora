export const edgeRoutes = Object.freeze([
  { method: "POST", path: "/functions/v1/live-session-start", functionName: "live-session-start", authentication: "supabase-user" },
  { method: "POST", path: "/functions/v1/livekit-token", functionName: "livekit-token", authentication: "supabase-user" },
  { method: "POST", path: "/functions/v1/live-session-end", functionName: "live-session-end", authentication: "supabase-user" },
]);

export function findEdgeRoute(method, path) {
  return edgeRoutes.find((route) => route.method === method && route.path === path) ?? null;
}
