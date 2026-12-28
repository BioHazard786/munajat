import { PencilSimpleIcon, SealCheckIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { cn } from "cn";

import { DuaSource } from "@/components/dua-source";
import { FavoriteButton } from "@/components/favorite-button";
import { TitleBar } from "@/components/title-bar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import type { Dua } from "@/db/schema";

const COLORS = ["fog", "lilac", "glow", "neon", "tan", "bubble"] as const;

/** Derived from the name, so a category keeps its color on every device. */
const categoryColor = (category: string) => {
  let sum = 0;
  for (const char of category) {
    sum = (sum * 31 + (char.codePointAt(0) ?? 0)) % 9973;
  }
  return COLORS[sum % COLORS.length];
};

export const duaElementId = (id: string) => `dua-${id}`;

export const DuaCard = ({
  dua,
  favorite,
  onCheck,
  onDelete,
  onEdit,
}: {
  dua: Dua;
  favorite: boolean;
  onCheck?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
}) => (
  <Card
    className="scroll-mt-20"
    data-target
    id={duaElementId(dua.id)}
    role="article"
    tabIndex={-1}
    variant={categoryColor(dua.category)}
  >
    <TitleBar label={dua.category}>
      <div className="flex h-full border-l">
        <Link
          aria-label={`Read ${dua.title}`}
          className={cn(buttonVariants({ variant: "segment" }))}
          from="/"
          resetScroll={false}
          search={(prev) => ({ ...prev, dua: dua.id })}
          to="/"
        >
          Read
        </Link>
        <FavoriteButton dua={dua} favorite={favorite} />
        {onEdit && onDelete ? (
          <>
            <Button aria-label={`Edit ${dua.title}`} onClick={onEdit} size="icon" variant="segment">
              <PencilSimpleIcon />
            </Button>
            <Button
              aria-label={`Delete ${dua.title}`}
              onClick={onDelete}
              size="icon"
              variant="segment"
            >
              <TrashIcon />
            </Button>
          </>
        ) : null}
      </div>
    </TitleBar>
    <CardContent className="flex flex-col gap-4">
      {dua.needsCheck ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="outline">Not checked yet</Badge>
          {onCheck ? (
            <Button
              aria-label={`Mark ${dua.title} as checked`}
              onClick={onCheck}
              size="sm"
              variant="secondary"
            >
              <SealCheckIcon data-icon="inline-start" />
              Mark as checked
            </Button>
          ) : null}
        </div>
      ) : null}
      <CardTitle>
        <h2>{dua.title}</h2>
      </CardTitle>
      <p
        className="type-quran text-[length:calc(1.75rem*var(--reading-scale))]/[2.4] whitespace-pre-line"
        dir="rtl"
        lang="ar"
      >
        {dua.arabic}
      </p>
      {dua.translation || dua.notes || dua.source ? <Separator /> : null}
      {dua.repeat > 1 ? <p className="type-label">Read {dua.repeat} times</p> : null}
      {dua.translation ? (
        <p className="text-[length:calc(1rem*var(--reading-scale))]/normal whitespace-pre-line">
          {dua.translation}
        </p>
      ) : null}
      {dua.notes ? <p className="whitespace-pre-line">{dua.notes}</p> : null}
      {dua.source ? <DuaSource source={dua.source} /> : null}
    </CardContent>
  </Card>
);
