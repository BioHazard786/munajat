import { FingerprintIcon, SignOutIcon } from "@phosphor-icons/react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { AccountAccess } from "@/components/account-access";
import { EmailField, PasswordField } from "@/components/credential-fields";
import { SiteHeader } from "@/components/site-header";
import { TitleBar } from "@/components/title-bar";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FieldGroup, FieldSeparator } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";
import { needsSetup } from "@/lib/setup";

export const Route = createFileRoute("/login")({ component: Login });

type Result = { error: { message?: string } | null };

function Login() {
  const navigate = Route.useNavigate();
  const { data: session } = authClient.useSession();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const checkSetup = useServerFn(needsSetup);

  // Not in a loader: a slow connection would leave the page blank until this answers.
  useEffect(() => {
    checkSetup()
      .then((needed) => (needed ? navigate({ replace: true, to: "/setup" }) : undefined))
      .catch(() => {});
  }, [checkSetup, navigate]);

  const run = async (action: () => Promise<Result>, onSuccess?: () => unknown) => {
    setBusy(true);
    setFailure("");
    try {
      const { error } = await action();
      if (error) {
        setFailure(error.message || "That didn’t work. Try again.");
        return;
      }
      await onSuccess?.();
    } catch {
      setFailure("Couldn’t reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  const signIn = (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(() =>
      authClient.signIn.email({
        email: String(data.get("email")),
        password: String(data.get("password")),
      }),
    );
  };

  return (
    <div className="min-h-dvh bg-sky pt-3 sm:pt-4">
      <SiteHeader signedIn={Boolean(session)} />
      <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
        <Card>
          <TitleBar className="[--mark:var(--primary)]" label="Munajat" striped />
          <CardHeader>
            <CardTitle>
              <h1>{session ? "Your account" : "Owner sign in"}</h1>
            </CardTitle>
            <CardDescription>
              {session
                ? `Signed in as ${session.user.email}.`
                : "Only needed to add or change duas. Reading is open to everyone."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {failure ? (
              <Alert variant="destructive">
                <AlertTitle>{failure}</AlertTitle>
              </Alert>
            ) : null}
            {session ? (
              <div className="flex flex-col gap-8">
                <AccountAccess />
                <Button
                  disabled={busy}
                  onClick={() => run(() => authClient.signOut())}
                  variant="secondary"
                >
                  <SignOutIcon data-icon="inline-start" />
                  Sign out
                </Button>
              </div>
            ) : (
              <form onSubmit={signIn}>
                <FieldGroup>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => authClient.signIn.passkey(),
                        // When an agent sent the owner here, the browser is already on its way back.
                        () =>
                          location.search.includes("sig=") ? undefined : navigate({ to: "/" }),
                      )
                    }
                  >
                    <FingerprintIcon data-icon="inline-start" />
                    Use a passkey
                  </Button>
                  <FieldSeparator>or</FieldSeparator>
                  <EmailField />
                  <PasswordField busy={busy} />
                  <Button disabled={busy} type="submit" variant="secondary">
                    Sign in
                  </Button>
                </FieldGroup>
              </form>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
