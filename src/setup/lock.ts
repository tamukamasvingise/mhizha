// The App lock uses the phone's own screen lock (fingerprint, face, PIN,
// pattern or password). Mhizha has no password of its own.
import { requireOptionalNativeModule } from "expo";
import * as LocalAuthentication from "expo-local-authentication";

/** True if the phone has a screen lock set. */
export async function phoneHasLock(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.getEnrolledLevelAsync()) !==
      LocalAuthentication.SecurityLevel.NONE
    );
  } catch {
    return false;
  }
}

/** Asks for the phone's lock. True when the User unlocked. */
export async function unlockWithPhone(): Promise<boolean> {
  try {
    const r = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock Mhizha",
    });
    return r.success;
  } catch {
    return false;
  }
}

// modules/secure-screen: Android's secure window flag. Absent outside the app.
const secureScreen = requireOptionalNativeModule<{
  setHidden(on: boolean): void;
}>("SecureScreen");

/**
 * While the App lock is on, the app's screens are hidden from the recent-apps
 * view and from screenshots; with it off, they show as usual.
 */
export function hideScreensWhenLocked(appLock: boolean): void {
  secureScreen?.setHidden(appLock);
}
