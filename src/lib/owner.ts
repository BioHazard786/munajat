import { getRequestHeaders, setResponseStatus } from "@tanstack/react-start/server";

import { auth } from "./auth";

/** Sign-up is closed, so anyone with a session is the owner. */
export const requireOwner = async () => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() });
  if (!session) {
    setResponseStatus(401);
    throw new Error("You're signed out. Sign in again to make changes.");
  }
  return session;
};
