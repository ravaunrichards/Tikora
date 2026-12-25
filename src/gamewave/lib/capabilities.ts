export type CapabilityState = "available" | "permission-required" | "unsupported";

export interface DeviceCapabilities {
  gamepad: CapabilityState;
  screenCapture: CapabilityState;
  camera: CapabilityState;
  microphone: CapabilityState;
  secureContext: boolean;
}

export function readCapabilities(): DeviceCapabilities {
  const secureContext = window.isSecureContext;
  return {
    gamepad: "getGamepads" in navigator ? "available" : "unsupported",
    screenCapture: secureContext && !!navigator.mediaDevices?.getDisplayMedia ? "permission-required" : "unsupported",
    camera: secureContext && !!navigator.mediaDevices?.getUserMedia ? "permission-required" : "unsupported",
    microphone: secureContext && !!navigator.mediaDevices?.getUserMedia ? "permission-required" : "unsupported",
    secureContext
  };
}