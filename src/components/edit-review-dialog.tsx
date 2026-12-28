import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { duaElementId } from "@/components/dua-card";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import type { Dua, DuaEdit } from "@/db/schema";
import { realChanges } from "@/lib/dua-edit";
import { reviewEdit } from "@/lib/duas";
import { putLocal, syncDuas } from "@/lib/local-db";

const FIELDS = [
  { label: "Title", name: "title" },
  { label: "Arabic", name: "arabic" },
  { label: "Category", name: "category" },
  { label: "Tags", name: "tags" },
  { label: "Translation", name: "translation" },
  { label: "Notes", name: "notes" },
  { label: "Source", name: "source" },
  { label: "Times to read", name: "repeat" },
] as const;

const Value = ({ label, name, of }: { label: string; name: keyof DuaEdit; of: DuaEdit }) => {
  const value = of[name];
  const text = Array.isArray(value) ? value.join(", ") : String(value ?? "");
  return (
    <div className="flex flex-col gap-1 p-3 not-last:border-b last:bg-secondary">
      <p className="type-label text-muted-foreground">{label}</p>
      {name === "arabic" ? (
        <p className="type-quran text-2xl/[2.4] whitespace-pre-line" dir="rtl" lang="ar">
          {text}
        </p>
      ) : (
        <p className="wrap-anywhere whitespace-pre-line">{text || "Empty"}</p>
      )}
    </div>
  );
};

/** Shows an agent's edit next to the current text. */
export const EditReviewDialog = ({ dua, onClose }: { dua: Dua; onClose: () => void }) => {
  const review = useServerFn(reviewEdit);
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);
  const changes = realChanges(dua, dua.pendingEdit) ?? {};

  const decide = async (approve: boolean) => {
    setFailure("");
    setSaving(true);
    try {
      await putLocal(await review({ data: { approve, id: dua.id, updatedAt: dua.updatedAt } }));
      toast.add({ title: approve ? "Edit approved" : "Edit discarded", type: "success" });
      onClose();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Something went wrong.");
      setSaving(false);
      // Brings in whatever changed meanwhile, so the owner sees it here.
      syncDuas().catch(console.error);
    }
  };

  return (
    <Dialog onOpenChange={(next) => next || onClose()} open>
      {/* The button that opened this may be gone, so focus goes to the card's buttons. */}
      <DialogContent
        className="sm:max-w-xl"
        finalFocus={() => document.querySelector<HTMLElement>(`#${duaElementId(dua.id)}`)}
      >
        <DialogHeader>
          <DialogTitle>Review edit</DialogTitle>
          <DialogDescription>
            An AI app suggested this for “{dua.title}”. Nobody else sees it until you approve it.
          </DialogDescription>
        </DialogHeader>
        {FIELDS.filter(({ name }) => changes[name] !== undefined).map(({ label, name }) => (
          <section className="flex flex-col gap-2" key={name}>
            <h3>{label}</h3>
            <div className="border">
              <Value label="Now" name={name} of={dua} />
              <Value label="Suggested" name={name} of={changes} />
            </div>
          </section>
        ))}
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        <DialogFooter>
          <Button disabled={saving} onClick={() => decide(false)} variant="secondary">
            Discard
          </Button>
          <Button disabled={saving} onClick={() => decide(true)}>
            Approve
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
