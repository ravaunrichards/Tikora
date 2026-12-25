export interface CaptureSession {
  stream: MediaStream;
  stop: () => void;
}

export async function startScreenCapture(): Promise<CaptureSession> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getDisplayMedia) {
    throw new Error("Screen capture is unavailable. Use a supported browser over HTTPS.");
  }
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 30, max: 60 } }, audio: true });
  return { stream, stop: () => stream.getTracks().forEach(track => track.stop()) };
}

export async function startCameraAndMicrophone(): Promise<CaptureSession> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Camera and microphone access is unavailable in this browser context.");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  return { stream, stop: () => stream.getTracks().forEach(track => track.stop()) };
}