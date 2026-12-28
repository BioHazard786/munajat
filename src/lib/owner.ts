import { getRequestHeaders, setResponseStatus } from "@tanstack/react-start/server";

import { auth } from "./auth";

/** Sign-up is closed, so anyone with a session is the owner. */
export const getOwner = () => auth.api.getSession({ headers: getRequestHeaders() });

export const requireOwner = async () => {
  const session = await getOwner();
  if (!session) {
    setResponseStatus(401);
    throw new Error("You're signed out. Sign in again to make changes.");
  }
  return session;
};
