export const mobileRoutes = [
  "home",
  "following",
  "discover",
  "create",
  "inbox",
  "profile",
  "live",
  "notifications",
  "settings",
] as const;

export type MobileRoute = (typeof mobileRoutes)[number];

export function isMobileRoute(value: string): value is MobileRoute {
  return (mobileRoutes as readonly string[]).includes(value);
}
