export interface ControllerProfile {
  leftKey: string;
  rightKey: string;
  axisIndex: number;
  axisDeadzone: number;
  leftButtonIndex: number;
  rightButtonIndex: number;
  selectedGamepadIndex: number;
  invertHorizontal: boolean;
  vibrationEnabled: boolean;
}

export const DEFAULT_CONTROLLER_PROFILE: ControllerProfile = {
  leftKey: "ArrowLeft",
  rightKey: "ArrowRight",
  axisIndex: 0,
  axisDeadzone: 0.2,
  leftButtonIndex: 14,
  rightButtonIndex: 15,
  selectedGamepadIndex: -1,
  invertHorizontal: false,
  vibrationEnabled: true
};

const STORAGE_KEY = "gamewave.controller-profile.v2";

export function normalizeControllerProfile(value: unknown): ControllerProfile {
  if (!value || typeof value !== "object" || Array.isArray(value)) return { ...DEFAULT_CONTROLLER_PROFILE };
  const parsed = value as Partial<ControllerProfile>;
  const validKey = (key: unknown): key is string =>
    typeof key === "string" && key.length > 0 && key.length <= 32 && !/[\u0000-\u001f]/.test(key);
  const leftKey = validKey(parsed.leftKey) ? parsed.leftKey : DEFAULT_CONTROLLER_PROFILE.leftKey;
  let rightKey = validKey(parsed.rightKey) ? parsed.rightKey : DEFAULT_CONTROLLER_PROFILE.rightKey;
  if (leftKey.toLowerCase() === rightKey.toLowerCase()) {
    rightKey = leftKey.toLowerCase() === DEFAULT_CONTROLLER_PROFILE.rightKey.toLowerCase()
      ? DEFAULT_CONTROLLER_PROFILE.leftKey
      : DEFAULT_CONTROLLER_PROFILE.rightKey;
  }
  const boundedIndex = (value: unknown, fallback: number, max: number) =>
    Number.isInteger(value) && Number(value) >= 0 && Number(value) <= max ? Number(value) : fallback;
  const leftButtonIndex = boundedIndex(parsed.leftButtonIndex, DEFAULT_CONTROLLER_PROFILE.leftButtonIndex, 31);
  let rightButtonIndex = boundedIndex(parsed.rightButtonIndex, DEFAULT_CONTROLLER_PROFILE.rightButtonIndex, 31);
  if (leftButtonIndex === rightButtonIndex) rightButtonIndex = DEFAULT_CONTROLLER_PROFILE.rightButtonIndex === leftButtonIndex
    ? DEFAULT_CONTROLLER_PROFILE.leftButtonIndex
    : DEFAULT_CONTROLLER_PROFILE.rightButtonIndex;
  const selectedGamepadIndex = Number.isInteger(parsed.selectedGamepadIndex)
    && Number(parsed.selectedGamepadIndex) >= -1 && Number(parsed.selectedGamepadIndex) <= 15
    ? Number(parsed.selectedGamepadIndex)
    : DEFAULT_CONTROLLER_PROFILE.selectedGamepadIndex;
  const axisIndex = boundedIndex(parsed.axisIndex, DEFAULT_CONTROLLER_PROFILE.axisIndex, 7);
  const axisDeadzone = typeof parsed.axisDeadzone === "number" && Number.isFinite(parsed.axisDeadzone)
    ? Math.min(0.8, Math.max(0.05, parsed.axisDeadzone))
    : DEFAULT_CONTROLLER_PROFILE.axisDeadzone;
  return {
    leftKey,
    rightKey,
    axisIndex,
    axisDeadzone,
    leftButtonIndex,
    rightButtonIndex,
    selectedGamepadIndex,
    invertHorizontal: typeof parsed.invertHorizontal === "boolean" ? parsed.invertHorizontal : DEFAULT_CONTROLLER_PROFILE.invertHorizontal,
    vibrationEnabled: typeof parsed.vibrationEnabled === "boolean" ? parsed.vibrationEnabled : DEFAULT_CONTROLLER_PROFILE.vibrationEnabled
  };
}

export function loadControllerProfile(): ControllerProfile {
  if (typeof window === "undefined") return { ...DEFAULT_CONTROLLER_PROFILE };
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      // Read and upgrade the previous profile version without losing keyboard settings.
      const legacy = window.localStorage.getItem("gamewave.controller-profile.v1");
      if (!legacy) return { ...DEFAULT_CONTROLLER_PROFILE };
      return normalizeControllerProfile(JSON.parse(legacy));
    }
    return normalizeControllerProfile(JSON.parse(stored));
  } catch {
    return { ...DEFAULT_CONTROLLER_PROFILE };
  }
}

export function saveControllerProfile(profile: ControllerProfile): void {
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizeControllerProfile(profile))); } catch { /* local storage may be unavailable */ }
  }
}

export function readGamepadDirection(profile: ControllerProfile): { left: boolean; right: boolean; connected: boolean } {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return { left: false, right: false, connected: false };
  const pads = Array.from(navigator.getGamepads()).filter((pad): pad is Gamepad => !!pad);
  const pad = profile.selectedGamepadIndex < 0
    ? pads[0]
    : pads.find(item => item.index === profile.selectedGamepadIndex);
  if (!pad) return { left: false, right: false, connected: false };
  const rawAxis = pad.axes[profile.axisIndex] ?? 0;
  const axis = Math.abs(rawAxis) < profile.axisDeadzone ? 0 : (profile.invertHorizontal ? -rawAxis : rawAxis);
  const leftButton = pad.buttons[profile.leftButtonIndex]?.pressed ?? false;
  const rightButton = pad.buttons[profile.rightButtonIndex]?.pressed ?? false;
  return {
    left: leftButton || axis < -profile.axisDeadzone,
    right: rightButton || axis > profile.axisDeadzone,
    connected: true
  };
}

export function getSelectedGamepad(profile: ControllerProfile): Gamepad | null {
  if (typeof navigator === "undefined" || !navigator.getGamepads) return null;
  const pads = Array.from(navigator.getGamepads()).filter((pad): pad is Gamepad => !!pad);
  return (profile.selectedGamepadIndex < 0
    ? pads[0]
    : pads.find(item => item.index === profile.selectedGamepadIndex)) ?? null;
}
