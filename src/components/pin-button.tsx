import { PushPinIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import type { Dua } from "@/db/schema";
import { useToggleMark } from "@/lib/use-toggle-mark";

export const PinButton = ({ dua, pinned }: { dua: Dua; pinned: boolean }) => {
  const toggle = useToggleMark("pins");

  const pin = async () => {
    // Said right away: the card moves, and syncing can take a moment.
    toast.add({ title: pinned ? "Unpinned" : "Pinned to the top", type: "success" });
    await toggle(dua.id);
  };

  return (
    <Button
      aria-label={`Pin ${dua.title}`}
      aria-pressed={pinned}
      onClick={pin}
      size="icon"
      variant="segment"
    >
      <PushPinIcon weight={pinned ? "fill" : "regular"} />
    </Button>
  );
};
