import { useEffect, useState } from "react";

export interface GamepadSummary {
  index: number;
  id: string;
  mapping: string;
  buttonsPressed: number;
  axes: number[];
}

function readGamepads(): GamepadSummary[] {
  if (!navigator.getGamepads) return [];
  return Array.from(navigator.getGamepads())
    .filter((pad): pad is Gamepad => !!pad)
    .map(pad => ({
      index: pad.index,
      id: pad.id,
      mapping: pad.mapping || "unknown",
      buttonsPressed: pad.buttons.filter(button => button.pressed).length,
      buttonCount: pad.buttons.length,
      axisCount: pad.axes.length,
      axes: Array.from(pad.axes)
    }));
}

export function useGamepads() {
  const [gamepads, setGamepads] = useState<GamepadSummary[]>(readGamepads);
  useEffect(() => {
    const refresh = () => {
      const next = readGamepads();
      setGamepads(current => JSON.stringify(current) === JSON.stringify(next) ? current : next);
    };
    window.addEventListener("gamepadconnected", refresh);
    window.addEventListener("gamepaddisconnected", refresh);
    let frame = 0;
    let active = true;
    const poll = () => {
      if (!active) return;
      refresh();
      frame = window.requestAnimationFrame(poll);
    };
    frame = window.requestAnimationFrame(poll);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("gamepadconnected", refresh);
      window.removeEventListener("gamepaddisconnected", refresh);
    };
  }, []);
  return gamepads;
}