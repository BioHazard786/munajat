import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { Dua } from "@/db/schema";
import { deleteDua } from "@/lib/duas";
import { deleteLocal } from "@/lib/local-db";

export const DeleteDialog = ({ dua, onClose }: { dua: Dua; onClose: () => void }) => {
  const remove = useServerFn(deleteDua);
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    setDeleting(true);
    try {
      await remove({ data: { id: dua.id } });
      await deleteLocal(dua.id);
      toast.add({ title: "Dua deleted", type: "success" });
      onClose();
    } catch (error) {
      setDeleting(false);
      toast.add({
        description: error instanceof Error ? error.message : undefined,
        title: "Not deleted",
        type: "error",
      });
    }
  };

  return (
    <AlertDialog onOpenChange={(next) => next || onClose()} open>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete “{dua.title}”?</AlertDialogTitle>
          <AlertDialogDescription>
            It will be removed for everyone. This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel variant="secondary">Cancel</AlertDialogCancel>
          <AlertDialogAction disabled={deleting} onClick={confirm}>
            {deleting ? <Spinner data-icon="inline-start" /> : null}
            Delete
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
