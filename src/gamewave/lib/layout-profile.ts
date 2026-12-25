export type LayoutTile = "game" | "camera" | "chat" | "players";
export type LayoutProfile = {
  name: string;
  preset: "gameplay" | "pip" | "split" | "community" | string;
  tiles: LayoutTile[];
  hidden: LayoutTile[];
};

export const activeLayoutStorageKey = "gamewave.active-layout-profile.v1";
export const layoutProfileEvent = "gamewave:layout-profile-change";

const fallbackProfile: LayoutProfile = {
  name: "Gameplay focus",
  preset: "gameplay",
  tiles: ["game", "camera", "chat", "players"],
  hidden: ["chat", "players"]
};

export function isLayoutProfile(value: unknown): value is LayoutProfile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Partial<LayoutProfile>;
  const allowed: LayoutTile[] = ["game", "camera", "chat", "players"];
  return typeof profile.name === "string"
    && typeof profile.preset === "string"
    && Array.isArray(profile.tiles)
    && Array.isArray(profile.hidden)
    && profile.tiles.every(tile => allowed.includes(tile))
    && profile.hidden.every(tile => allowed.includes(tile))
    && profile.tiles.includes("game")
    && new Set(profile.tiles).size === profile.tiles.length;
}

export function readActiveLayoutProfile(): LayoutProfile {
  try {
    const raw = localStorage.getItem(activeLayoutStorageKey);
    if (!raw) return fallbackProfile;
    const parsed: unknown = JSON.parse(raw);
    return isLayoutProfile(parsed) ? parsed : fallbackProfile;
  } catch {
    return fallbackProfile;
  }
}

export function publishLayoutProfile(profile: LayoutProfile): void {
  if (!isLayoutProfile(profile)) return;
  try {
    localStorage.setItem(activeLayoutStorageKey, JSON.stringify(profile));
  } catch {
    // The in-memory event still updates the running compositor if storage is blocked.
  }
  window.dispatchEvent(new CustomEvent<LayoutProfile>(layoutProfileEvent, { detail: profile }));
}
