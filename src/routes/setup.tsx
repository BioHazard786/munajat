import { KeyIcon } from "@phosphor-icons/react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";

import { EmailField, PasswordField } from "@/components/credential-fields";
import { SiteHeader } from "@/components/site-header";
import { TitleBar } from "@/components/title-bar";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { authClient } from "@/lib/auth-client";
import { createOwner, needsSetup } from "@/lib/setup";

export const Route = createFileRoute("/setup")({ component: Setup });

function Setup() {
  const navigate = Route.useNavigate();
  const create = useServerFn(createOwner);
  const checkSetup = useServerFn(needsSetup);
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    checkSetup()
      .then((needed) => (needed ? undefined : navigate({ replace: true, to: "/login" })))
      .catch(() => {});
  }, [checkSetup, navigate]);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setFailure("");
    try {
      await create({ data: { code: String(form.get("code")), email, password } });
    } catch (error) {
      setFailure(
        error instanceof Error && !(error instanceof TypeError)
          ? error.message
          : "Couldn’t reach the server. Check your connection and try again.",
      );
      setBusy(false);
      return;
    }
    // The account exists now. If signing in fails, the next page is where to do it by hand.
    await authClient.signIn.email({ email, password }).catch(() => null);
    await navigate({ replace: true, to: "/login" });
  };

  return (
    <div className="min-h-dvh bg-sky pt-3 sm:pt-4">
      <SiteHeader signedIn={false} />
      <main className="mx-auto w-full max-w-md px-4 py-12 sm:py-20">
        <Card>
          <TitleBar className="[--mark:var(--primary)]" label="Munajat" striped />
          <CardHeader>
            <CardTitle>
              <h1>Set up Munajat</h1>
            </CardTitle>
            <CardDescription>
              Create the owner’s account, the only one that can add or change duas. This page closes
              once it exists.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            {failure ? (
              <Alert variant="destructive">
                <AlertTitle>{failure}</AlertTitle>
              </Alert>
            ) : null}
            <form onSubmit={submit}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="code">Setup code</FieldLabel>
                  <InputGroup>
                    <InputGroupInput
                      aria-describedby="code-hint"
                      autoCapitalize="none"
                      autoComplete="off"
                      id="code"
                      name="code"
                      required
                      spellCheck={false}
                    />
                    <InputGroupAddon>
                      <KeyIcon />
                    </InputGroupAddon>
                  </InputGroup>
                  <FieldDescription id="code-hint">
                    The SETUP_CODE this site was deployed with.
                  </FieldDescription>
                </Field>
                <EmailField />
                <PasswordField busy={busy} isNew />
                <Button disabled={busy} type="submit">
                  Create account
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
