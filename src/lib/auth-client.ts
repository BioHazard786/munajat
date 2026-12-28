import { oauthProviderClient } from "@better-auth/oauth-provider/client";
import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/react";

// oauthProviderClient passes an agent's sign-in request along with the owner's sign-in.
export const authClient = createAuthClient({ plugins: [passkeyClient(), oauthProviderClient()] });
