import { PencilSimpleIcon, TrashIcon } from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";

import { DuaStatus } from "@/components/dua-status";
import { DuaTags } from "@/components/dua-tags";
import { DuaSource } from "@/components/dua-source";
import { FavoriteButton } from "@/components/favorite-button";
import { PinButton } from "@/components/pin-button";
import { TitleBar } from "@/components/title-bar";
import { Button } from "@/components/ui/button";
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
  onReview,
  onTag,
  pinned,
}: {
  dua: Dua;
  favorite: boolean;
  onCheck?: () => void;
  onDelete?: () => void;
  onEdit?: () => void;
  /** Set for the owner when an agent's edit is waiting. */
  onReview?: () => void;
  onTag: (tag: string) => void;
  pinned: boolean;
}) => (
  <Card
    className="relative scroll-mt-20"
    data-target
    id={duaElementId(dua.id)}
    role="article"
    tabIndex={-1}
    variant={categoryColor(dua.category)}
  >
    <TitleBar label={dua.category}>
      <div className="relative z-10 flex h-full border-l">
        <FavoriteButton dua={dua} favorite={favorite} />
        <PinButton dua={dua} pinned={pinned} />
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
    <DuaStatus className="-mt-(--card-spacing)" dua={dua} onCheck={onCheck} onReview={onReview} />
    <CardContent className="flex flex-col gap-4">
      <CardTitle>
        <h2>
          {/* Stretched over the whole card. Buttons and links inside it sit above, with z-10. */}
          <Link
            className="after:absolute after:inset-0"
            from="/"
            resetScroll={false}
            search={(prev) => ({ ...prev, dua: dua.id })}
            to="/"
          >
            {dua.title}
          </Link>
        </h2>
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
      <DuaTags onTag={onTag} tags={dua.tags} />
    </CardContent>
  </Card>
);
