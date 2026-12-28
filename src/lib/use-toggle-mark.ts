import { authClient } from "./auth-client";
import { type Mark, syncMarks, toggleMark } from "./local-db";

/** Stars or pins a dua, or undoes it. */
export const useToggleMark = (mark: Mark) => {
  const { data: session } = authClient.useSession();

  return async (id: string) => {
    await toggleMark(mark, id);
    if (session) {
      // Offline or signed out, the next sync sends it.
      await syncMarks(mark).catch(console.error);
    }
  };
};
