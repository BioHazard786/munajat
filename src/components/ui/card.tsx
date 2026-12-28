import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const cardVariants = cva(
  "group/card flex flex-col gap-(--card-spacing) overflow-hidden rounded-none py-(--card-spacing) text-sm/relaxed text-card-foreground border shadow-md [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(6)] has-data-[slot=card-footer]:pb-0 has-data-[slot=title-bar]:pt-0 has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] data-[size=sm]:has-data-[slot=card-footer]:pb-0 *:[img:first-child]:rounded-none *:[img:last-child]:rounded-none",
  {
    variants: {
      variant: {
        default: "bg-card",
        fog: "bg-[light-dark(#e4e0f2,#242136)] [--bar:light-dark(#b0a8d1,#4a4272)]",
        lilac: "bg-[light-dark(#ffedff,#2b1c2e)] [--bar:light-dark(#fdb3ff,#6b2f70)]",
        glow: "bg-[light-dark(#fff5e3,#2c2415)] [--bar:light-dark(#ffb835,#6e4c0c)]",
        neon: "bg-[light-dark(#e9ffee,#16281b)] [--bar:light-dark(#7cff98,#1f6033)]",
        tan: "bg-[light-dark(#ffe9dc,#2c2019)] [--bar:light-dark(#f6c1a8,#6b4432)]",
        bubble: "bg-[light-dark(#ffdce3,#2e1a20)] [--bar:light-dark(#ff8ba6,#7a3245)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Card({
  className,
  variant,
  size = "default",
  ...props
}: React.ComponentProps<"div"> & VariantProps<typeof cardVariants> & { size?: "default" | "sm" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(cardVariants({ variant }), className)}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 rounded-none px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "font-heading text-3xl/none tracking-tight font-normal group-data-[size=sm]/card:text-lg",
        className,
      )}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="card-description" className={cn("text-sm/relaxed", className)} {...props} />
  );
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="card-content" className={cn("px-(--card-spacing)", className)} {...props} />
  );
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center rounded-none border-t p-(--card-spacing)", className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardFooter, CardTitle, CardAction, CardDescription, CardContent };
