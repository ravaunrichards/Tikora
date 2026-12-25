type HapticGamepad = Gamepad & {
  vibrationActuator?: {
    playEffect: (type: "dual-rumble", parameters: {
      duration: number;
      strongMagnitude: number;
      weakMagnitude: number;
    }) => Promise<string>;
  };
};

/** Best-effort rumble for the selected controller; unsupported devices fail harmlessly. */
export function playGamepadRumble(
  enabled: boolean,
  duration = 110,
  magnitude = 0.45,
  selectedGamepadIndex = -1
): void {
  if (!enabled || typeof navigator === "undefined" || !navigator.getGamepads) return;
  const pads = Array.from(navigator.getGamepads()).filter((pad): pad is Gamepad => !!pad);
  const pad = selectedGamepadIndex < 0
    ? pads[0]
    : pads.find(item => item.index === selectedGamepadIndex);
  const actuator = pad ? (pad as HapticGamepad).vibrationActuator : undefined;
  if (!actuator?.playEffect) return;
  const parameters = {
    duration: Math.max(0, Math.min(500, duration)),
    strongMagnitude: Math.max(0, Math.min(1, magnitude)),
    weakMagnitude: Math.max(0, Math.min(1, magnitude * 0.65))
  };
  void actuator.playEffect("dual-rumble", parameters).catch(() => undefined);
}
