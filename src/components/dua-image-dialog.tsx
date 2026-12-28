import { DownloadSimpleIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { cn } from "cn";
import { useEffect, useState } from "react";

import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { Dua } from "@/db/schema";
import { createDuaImage } from "@/lib/dua-image";

export const DuaImageDialog = ({ dua, onClose }: { dua: Dua; onClose: () => void }) => {
  const [image, setImage] = useState<{ file: File; url: string }>();
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let closed = false;
    let url = "";
    createDuaImage(dua).then(
      (file) => {
        if (!closed) {
          url = URL.createObjectURL(file);
          setImage({ file, url });
        }
      },
      (error: unknown) => {
        console.error(error);
        setFailure(error instanceof Error ? error.message : "Couldn’t make the image.");
      },
    );
    return () => {
      closed = true;
      URL.revokeObjectURL(url);
    };
  }, [dua]);

  const share = async (file: File) => {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      // Closing the share menu also lands here, and needs no message.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setFailure("Couldn’t open the share menu. Download the image instead.");
      }
    }
  };

  return (
    <Dialog onOpenChange={(next) => next || onClose()} open>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Share as an image</DialogTitle>
          <DialogDescription>For WhatsApp, Instagram or anywhere else.</DialogDescription>
        </DialogHeader>
        {failure ? (
          <Alert variant="destructive">
            <AlertTitle>{failure}</AlertTitle>
          </Alert>
        ) : null}
        {!image && !failure ? <Spinner /> : null}
        {image ? (
          <>
            <img
              alt={`Preview of “${dua.title}” with its Arabic, translation and source`}
              className="mx-auto max-h-[60dvh] border object-contain"
              src={image.url}
            />
            <DialogFooter>
              <a
                className={cn(buttonVariants({ variant: "secondary" }))}
                download={image.file.name}
                href={image.url}
              >
                <DownloadSimpleIcon data-icon="inline-start" />
                Download
              </a>
              {navigator.canShare?.({ files: [image.file] }) ? (
                <Button onClick={() => share(image.file)}>
                  <ShareNetworkIcon data-icon="inline-start" />
                  Share
                </Button>
              ) : null}
            </DialogFooter>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
};
