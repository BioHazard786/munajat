import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { Dua } from "@/db/schema";
import { duaInput, saveDua } from "@/lib/duas";
import { putLocal } from "@/lib/local-db";

type Errors = Partial<Record<keyof z.infer<typeof duaInput>, string[]>>;

const FIELDS = [
  { label: "Title", name: "title" },
  { label: "Arabic", name: "arabic" },
  { label: "Category", name: "category" },
  { label: "Tags, separated by commas (optional)", name: "tags" },
  { label: "Translation (optional)", name: "translation" },
  { label: "Notes, or when to read it (optional)", name: "notes" },
  { label: "Source (optional)", name: "source" },
  { label: "Times to read", name: "repeat" },
] as const;

/** Mount with a new `key` for each dua, so the id and field values start fresh. */
export const DuaForm = ({
  categories,
  dua,
  onClose,
  open,
}: {
  categories: string[];
  dua?: Dua;
  onClose: () => void;
  open: boolean;
}) => {
  const save = useServerFn(saveDua);
  const [id] = useState(() => dua?.id ?? crypto.randomUUID());
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const parsed = duaInput.safeParse({
      ...Object.fromEntries(data),
      id,
      tags: String(data.get("tags"))
        .split(",")
        .filter((tag) => tag.trim()),
    });
    setFailure("");
    setErrors(parsed.success ? {} : z.flattenError(parsed.error).fieldErrors);
    if (!parsed.success) {
      return;
    }
    setSaving(true);
    try {
      await putLocal(await save({ data: parsed.data }));
      toast.add({ title: dua ? "Changes saved" : "Dua added", type: "success" });
      onClose();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  return (
    // A stray tap outside must not throw away typed text.
    <Dialog disablePointerDismissal onOpenChange={(next) => next || onClose()} open={open}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{dua ? "Edit dua" : "Add a dua"}</DialogTitle>
          <DialogDescription>Everyone who opens Munajat can read this.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-6" noValidate onSubmit={submit}>
          <FieldGroup>
            {FIELDS.map(({ label, name }) => {
              const props = {
                "aria-describedby": errors[name] ? `${name}-error` : undefined,
                "aria-invalid": Boolean(errors[name]),
                onChange: () => setErrors((prev) => ({ ...prev, [name]: undefined })),
                defaultValue: name === "tags" ? dua?.tags.join(", ") : dua?.[name],
                id: name,
                name,
              };
              return (
                <Field data-invalid={Boolean(errors[name])} key={name}>
                  <FieldLabel htmlFor={name}>{label}</FieldLabel>
                  {name === "arabic" ? (
                    <Textarea
                      {...props}
                      className="type-quran text-2xl/[2.4] md:text-2xl/[2.4]"
                      dir="rtl"
                      lang="ar"
                    />
                  ) : null}
                  {name === "translation" || name === "notes" ? <Textarea {...props} /> : null}
                  {name === "title" || name === "source" ? <Input {...props} /> : null}
                  {name === "category" ? (
                    <Input {...props} autoComplete="off" list="categories" />
                  ) : null}
                  {name === "tags" ? (
                    <Input {...props} autoComplete="off" placeholder="forgiveness, anxiety" />
                  ) : null}
                  {name === "repeat" ? (
                    <Input
                      {...props}
                      defaultValue={dua?.repeat ?? 1}
                      inputMode="numeric"
                      max={1000}
                      min={1}
                      type="number"
                    />
                  ) : null}
                  <FieldError id={`${name}-error`}>{errors[name]?.[0]}</FieldError>
                </Field>
              );
            })}
          </FieldGroup>
          <datalist id="categories">
            {categories.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
          {failure ? (
            <Alert variant="destructive">
              <AlertTitle>Not saved. {failure}</AlertTitle>
            </Alert>
          ) : null}
          <DialogFooter>
            <DialogClose render={<Button variant="secondary" />}>Cancel</DialogClose>
            <Button disabled={saving} type="submit">
              {saving ? <Spinner data-icon="inline-start" /> : null}
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
