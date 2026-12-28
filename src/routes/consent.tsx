import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { SiteHeader } from "@/components/site-header";
import { TitleBar } from "@/components/title-bar";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { authClient } from "@/lib/auth-client";
import { getConsentRequest } from "@/lib/consent";

export const Route = createFileRoute("/consent")({ component: Consent });

function Consent() {
  const load = useServerFn(getConsentRequest);
  const { data: session } = authClient.useSession();
  const [asking, setAsking] = useState<Awaited<ReturnType<typeof getConsentRequest>>>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load({ data: location.search })
      .then(setAsking)
      .catch((error: unknown) =>
        setFailure(error instanceof Error ? error.message : "Something went wrong."),
      );
  }, [load]);

  const answer = async (accept: boolean) => {
    setBusy(true);
    setFailure("");
    try {
      // On success the browser is sent back to the app.
      const { error } = await authClient.oauth2.consent({ accept });
      if (error) {
        setFailure(error.message || "That didn’t work. Go back to the app and connect again.");
        setBusy(false);
      }
    } catch {
      setFailure("Couldn’t reach the server. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <div className="min-h-dvh bg-sky pt-3 sm:pt-4">
      <SiteHeader signedIn={Boolean(session)} />
      <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
        <Card>
          <TitleBar className="[--mark:var(--primary)]" label="Munajat" striped />
          <CardHeader>
            <CardTitle>
              <h1>Connect an app</h1>
            </CardTitle>
            {asking ? (
              <CardDescription className="wrap-anywhere">
                An app calling itself “{asking.name ?? "Unnamed"}” wants to search your duas and add
                new ones. It can’t edit or delete.
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {failure ? (
              <Alert variant="destructive">
                <AlertTitle>{failure}</AlertTitle>
              </Alert>
            ) : null}
            {asking ? (
              <>
                <p className="wrap-anywhere">
                  Access goes to <strong>{asking.sendsTo}</strong>. Allow it only if you just
                  started this yourself and recognize that address.
                </p>
                <div className="flex flex-col gap-4">
                  <Button disabled={busy} onClick={() => answer(true)}>
                    Allow
                  </Button>
                  <Button disabled={busy} onClick={() => answer(false)} variant="secondary">
                    Don’t allow
                  </Button>
                </div>
              </>
            ) : null}
            {!asking && !failure ? <Spinner /> : null}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
