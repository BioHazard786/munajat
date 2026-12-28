import { UserIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";

const BAR = "flex h-11 border bg-card shadow-md";

export const SiteHeader = ({
  children,
  signedIn,
  start,
}: {
  /** Extra buttons at the end of the right-hand bar. */
  children?: ReactNode;
  signedIn: boolean;
  /** Extra buttons after the name. */
  start?: ReactNode;
}) => (
  <header className="sticky top-3 z-40 mx-auto flex w-full max-w-6xl justify-between gap-3 px-4 sm:top-4 sm:px-6">
    <div className={BAR}>
      <Link
        className={cn(
          buttonVariants({ variant: "segment" }),
          "font-heading text-2xl tracking-tight normal-case",
        )}
        to="/"
      >
        Munajat
      </Link>
      {start}
    </div>
    <div className={BAR}>
      <Link className={cn(buttonVariants({ variant: "segment" }))} to="/login">
        <UserIcon className="sm:hidden" />
        <span className="max-sm:sr-only">{signedIn ? "Your account" : "Owner sign in"}</span>
      </Link>
      {children}
    </div>
  </header>
);
