import { StarIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import type { Dua } from "@/db/schema";
import { authClient } from "@/lib/auth-client";
import { syncFavorites, toggleFavorite } from "@/lib/local-db";

export const FavoriteButton = ({ dua, favorite }: { dua: Dua; favorite: boolean }) => {
  const { data: session } = authClient.useSession();

  const toggle = async () => {
    await toggleFavorite(dua.id);
    if (session) {
      // Offline or signed out, the next sync sends it.
      await syncFavorites().catch(console.error);
    }
  };

  return (
    <Button
      aria-label={`Favorite ${dua.title}`}
      aria-pressed={favorite}
      onClick={toggle}
      size="icon"
      variant="segment"
    >
      <StarIcon weight={favorite ? "fill" : "regular"} />
    </Button>
  );
};
