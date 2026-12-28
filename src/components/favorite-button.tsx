import { StarIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import type { Dua } from "@/db/schema";
import { useToggleMark } from "@/lib/use-toggle-mark";

export const FavoriteButton = ({ dua, favorite }: { dua: Dua; favorite: boolean }) => {
  const toggle = useToggleMark("favorites");

  return (
    <Button
      aria-label={`Favorite ${dua.title}`}
      aria-pressed={favorite}
      onClick={() => toggle(dua.id)}
      size="icon"
      variant="segment"
    >
      <StarIcon weight={favorite ? "fill" : "regular"} />
    </Button>
  );
};
