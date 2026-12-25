import { useCallback, useState } from "react";
import { DEFAULT_CONTROLLER_PROFILE, loadControllerProfile, saveControllerProfile, type ControllerProfile } from "../lib/controller-profile";

export function useControllerProfile() {
  const [profile, setProfile] = useState<ControllerProfile>(loadControllerProfile);
  const update = useCallback((patch: Partial<ControllerProfile>) => {
    setProfile(current => {
      const next = { ...current, ...patch };
      saveControllerProfile(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => {
    saveControllerProfile(DEFAULT_CONTROLLER_PROFILE);
    setProfile(DEFAULT_CONTROLLER_PROFILE);
  }, []);
  return { profile, update, reset };
}
