import { useEffect, useState } from "react";

import { syncDuas, syncMarks } from "./local-db";

/** Runs now, on reconnect, and whenever the app comes back into view. Returns a cleanup. */
const onWake = (run: () => unknown) => {
  const wake = () => {
    if (document.visibilityState !== "hidden") {
      run();
    }
  };
  wake();
  addEventListener("online", wake);
  document.addEventListener("visibilitychange", wake);
  return () => {
    removeEventListener("online", wake);
    document.removeEventListener("visibilitychange", wake);
  };
};

/** Keeps the local copy fresh, and the owner's favorites and pins the same on all their devices. */
export const useSync = (signedIn: boolean) => {
  const [status, setStatus] = useState<"syncing" | "synced" | "failed">("syncing");

  useEffect(
    () =>
      onWake(() =>
        syncDuas().then(
          () => setStatus("synced"),
          () => setStatus("failed"),
        ),
      ),
    [],
  );

  useEffect(
    () =>
      signedIn
        ? onWake(() =>
            Promise.all([syncMarks("favorites"), syncMarks("pins")]).catch(console.error),
          )
        : undefined,
    [signedIn],
  );

  return status;
};
