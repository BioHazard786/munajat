import type { ReactNode } from "react";

import { cn } from "cn";

/** The retro window bar: a square, a label, optional stripes, then any buttons. */
export const TitleBar = ({
  children,
  className,
  label,
  striped,
}: {
  children?: ReactNode;
  className?: string;
  label: ReactNode;
  striped?: boolean;
}) => (
  <div
    className={cn("flex h-10 shrink-0 items-center border-b bg-(--bar,var(--card))", className)}
    data-slot="title-bar"
  >
    <span aria-hidden className="mx-2.5 size-2.5 shrink-0 bg-(--mark,var(--foreground))" />
    <span className="min-w-0 truncate type-label">{label}</span>
    <span aria-hidden className={cn("mx-2.5 h-3 min-w-4 flex-1", striped && "bg-stripes")} />
    {children}
  </div>
);
