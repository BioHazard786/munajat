import {
  DesktopIcon,
  DeviceMobileIcon,
  DeviceTabletIcon,
  FingerprintIcon,
  PlugsConnectedIcon,
} from "@phosphor-icons/react";
import { useServerFn } from "@tanstack/react-start";
import { type ReactNode, useEffect, useState } from "react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { disconnectApp, getAccess, revokeSession } from "@/lib/account";
import { authClient } from "@/lib/auth-client";
import { describeDevice } from "@/lib/user-agent";

const DEVICE_ICONS = {
  desktop: DesktopIcon,
  mobile: DeviceMobileIcon,
  tablet: DeviceTabletIcon,
};

const day = (date: Date | null) => date?.toLocaleDateString(undefined, { dateStyle: "medium" });

const Section = ({
  children,
  count,
  title,
}: {
  children: ReactNode;
  count: string;
  title: string;
}) => (
  <section className="flex flex-col gap-3">
    <div className="flex justify-between gap-3 type-label">
      <h2>{title}</h2>
      <span>{count}</span>
    </div>
    {children}
  </section>
);

const Row = ({
  children,
  detail,
  icon,
  title,
}: {
  /** The button or badge at the end. */
  children: ReactNode;
  detail: string;
  icon: ReactNode;
  title: string;
}) => (
  <li className="flex items-center gap-3 border-b p-3 last:border-b-0 [&>svg]:size-5 [&>svg]:shrink-0">
    {icon}
    <div className="min-w-0 flex-1 wrap-anywhere">
      <p>{title}</p>
      <p className="text-muted-foreground">{detail}</p>
    </div>
    {children}
  </li>
);

/** Every passkey, device and app that can reach the owner's account. */
export const AccountAccess = () => {
  const load = useServerFn(getAccess);
  const revoke = useServerFn(revokeSession);
  const disconnect = useServerFn(disconnectApp);
  const [access, setAccess] = useState<Awaited<ReturnType<typeof getAccess>>>();
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load()
      .then(setAccess)
      .catch(() =>
        setFailure("Couldn’t load your passkeys, sessions and apps. Reload the page to try again."),
      );
  }, [load]);

  const change = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setFailure("");
    try {
      await action();
      toast.add({ title: done, type: "success" });
      setAccess(await load());
    } catch (error) {
      setFailure(
        error instanceof Error && !(error instanceof TypeError)
          ? error.message
          : "Couldn’t reach the server. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  /** Better Auth's client returns errors instead of throwing them. */
  const changePasskey = (
    action: () => Promise<{ error: { code?: string; message?: string } | null }>,
    done: string,
  ) =>
    change(async () => {
      const { error } = await action();
      if (error) {
        throw new Error(
          error.code === "SESSION_NOT_FRESH"
            ? "For safety, sign out and sign in again before adding a passkey."
            : error.message || "That didn’t work. Try again.",
        );
      }
    }, done);

  return (
    <>
      {failure ? (
        <Alert variant="destructive">
          <AlertTitle>{failure}</AlertTitle>
        </Alert>
      ) : null}
      {!access && !failure ? <Spinner /> : null}
      {access ? (
        <>
          <Section count={`${access.passkeys.length} added`} title="Passkeys">
            {access.passkeys.length > 0 ? (
              <ul className="border">
                {access.passkeys.map(({ createdAt, id, name }) => (
                  <Row
                    detail={createdAt ? `Added ${day(createdAt)}` : ""}
                    icon={<FingerprintIcon />}
                    key={id}
                    title={name || "Passkey"}
                  >
                    <Button
                      aria-label={`Remove ${name || "passkey"}`}
                      disabled={busy}
                      onClick={() =>
                        changePasskey(
                          () => authClient.passkey.deletePasskey({ id }),
                          "Passkey removed",
                        )
                      }
                      size="sm"
                      variant="ghost"
                    >
                      Remove
                    </Button>
                  </Row>
                ))}
              </ul>
            ) : null}
            <Button
              disabled={busy}
              onClick={() =>
                changePasskey(
                  () =>
                    authClient.passkey.addPasskey({
                      name: describeDevice(navigator.userAgent).label,
                    }),
                  "Passkey added",
                )
              }
            >
              <FingerprintIcon data-icon="inline-start" />
              Add a passkey
            </Button>
          </Section>

          <Section count={`${access.sessions.length} signed in`} title="Sessions">
            <ul className="border">
              {access.sessions.map(({ createdAt, current, id, userAgent }) => {
                const { kind, label } = describeDevice(userAgent);
                const Icon = DEVICE_ICONS[kind];
                return (
                  <Row
                    detail={`Signed in ${day(createdAt)}`}
                    icon={<Icon />}
                    key={id}
                    title={label}
                  >
                    {current ? (
                      <Badge variant="outline">This device</Badge>
                    ) : (
                      <Button
                        aria-label={`Revoke ${label}`}
                        disabled={busy}
                        onClick={() => change(() => revoke({ data: { id } }), "Session revoked")}
                        size="sm"
                        variant="ghost"
                      >
                        Revoke
                      </Button>
                    )}
                  </Row>
                );
              })}
            </ul>
          </Section>

          <Section count={`${access.apps.length} connected`} title="Connected apps">
            {access.apps.length > 0 ? (
              <ul className="border">
                {access.apps.map(({ clientId, createdAt, name, sendsTo }) => (
                  <Row
                    detail={[sendsTo, `Connected ${day(createdAt)}`].filter(Boolean).join(" · ")}
                    icon={<PlugsConnectedIcon />}
                    key={clientId}
                    title={name || "Unnamed app"}
                  >
                    <Button
                      aria-label={`Disconnect ${name || "unnamed app"}`}
                      disabled={busy}
                      onClick={() =>
                        change(() => disconnect({ data: { clientId } }), "App disconnected")
                      }
                      size="sm"
                      variant="ghost"
                    >
                      Disconnect
                    </Button>
                  </Row>
                ))}
              </ul>
            ) : null}
            <p className="text-muted-foreground">
              Revoking a session doesn’t disconnect apps. Agents that use the fixed MCP_TOKEN aren’t
              listed here.
            </p>
          </Section>
        </>
      ) : null}
    </>
  );
};
