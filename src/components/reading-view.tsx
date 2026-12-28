import {
  ArrowCounterClockwiseIcon,
  CaretLeftIcon,
  CaretRightIcon,
  CheckIcon,
  CircleHalfIcon,
  CopyIcon,
  ImageIcon,
  ShareNetworkIcon,
} from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState } from "react";

import { DuaImageDialog } from "@/components/dua-image-dialog";
import { DuaStatus } from "@/components/dua-status";
import { DuaTags } from "@/components/dua-tags";
import { DuaSource } from "@/components/dua-source";
import { FavoriteButton } from "@/components/favorite-button";
import { PinButton } from "@/components/pin-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { toast } from "@/components/ui/toast";
import type { Dua } from "@/db/schema";
import { getTextScale, setTextScale, TEXT_SCALES, toggleTheme } from "@/lib/display";
import { progressToday, saveProgress } from "@/lib/local-db";

const useScreenAwake = () => {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let closed = false;
    // The browser drops the lock whenever the page is hidden, so ask again on return.
    const request = async () => {
      if (document.visibilityState === "hidden") {
        return;
      }
      try {
        const next = await navigator.wakeLock.request("screen");
        if (closed) {
          await next.release();
        } else {
          lock = next;
        }
      } catch {
        // Not supported, or refused to save battery. Reading works without it.
      }
    };
    void request();
    document.addEventListener("visibilitychange", request);
    return () => {
      closed = true;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
};

const copy = async (text: string, title: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast.add({ title, type: "success" });
  } catch {
    toast.add({ title: "Couldn’t copy", type: "error" });
  }
};

const share = async (dua: Dua) => {
  const url = `${location.origin}/?dua=${dua.id}`;
  if (!navigator.share) {
    await copy(url, "Link copied");
    return;
  }
  try {
    await navigator.share({ title: dua.title, url });
  } catch (error) {
    // Closing the share menu also lands here, and needs no message.
    if (!(error instanceof DOMException && error.name === "AbortError")) {
      await copy(url, "Link copied");
    }
  }
};

const Counter = ({
  autoFocus,
  initial = 0,
  onChange,
  onFinished,
  target,
}: {
  autoFocus?: boolean;
  initial?: number;
  onChange?: (count: number) => void;
  /** Runs shortly after the last count, so extra taps don't land on the next dua. */
  onFinished?: () => void;
  target: number;
}) => {
  const [count, setCount] = useState(Math.min(initial, target));
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const done = count >= target;

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (next: number) => {
    clearTimeout(timer.current);
    setCount(next);
    onChange?.(next);
    if (next === target && onFinished) {
      timer.current = setTimeout(onFinished, 600);
    }
  };

  return (
    <>
      <Button
        aria-label={done ? "Finished" : "Count one"}
        autoFocus={autoFocus}
        className="h-14 min-w-0 flex-1 text-lg data-disabled:opacity-100"
        disabled={done}
        focusableWhenDisabled
        onClick={() => change(count + 1)}
      >
        {done ? <CheckIcon data-icon="inline-start" /> : null}
        {count} / {target}
      </Button>
      <span className="sr-only" role="status">
        {count > 0 ? `${count} of ${target}` : ""}
      </span>
      <Button
        aria-label="Start the count again"
        className="size-14"
        disabled={count === 0}
        focusableWhenDisabled
        onClick={() => change(0)}
        size="icon"
        variant="secondary"
      >
        <ArrowCounterClockwiseIcon />
      </Button>
    </>
  );
};

/** The counter in a routine: picks up today's count and keeps it on this device. */
const RoutineCounter = ({ dua, onFinished }: { dua: Dua; onFinished: () => void }) => {
  const progress = useLiveQuery(progressToday);
  return progress ? (
    <Counter
      autoFocus
      initial={progress.get(dua.id)}
      onChange={(count) => saveProgress(dua.id, count)}
      onFinished={onFinished}
      target={dua.repeat}
    />
  ) : null;
};

export const ReadingView = ({
  dua,
  favorite,
  onCheck,
  onClose,
  onFinished,
  onNext,
  onPrevious,
  onTag,
  pinned,
}: {
  dua: Dua;
  favorite: boolean;
  onCheck?: () => void;
  onClose: () => void;
  /** Set in a routine: runs once this dua has been read as often as it should. */
  onFinished?: () => void;
  /** Missing at the end of the list. */
  onNext?: () => void;
  /** Missing at the start of the list. */
  onPrevious?: () => void;
  onTag: (tag: string) => void;
  pinned: boolean;
}) => {
  const [picturing, setPicturing] = useState(false);
  const [scale, setScale] = useState(getTextScale);
  const smaller = TEXT_SCALES.findLast((step) => step < scale);
  const larger = TEXT_SCALES.find((step) => step > scale);

  // The arrow keys belong to whatever is open on top.
  const enabled = !picturing;

  useScreenAwake();
  useHotkey("ArrowLeft", () => onPrevious?.(), {
    enabled,
    meta: { name: "Previous dua" },
  });
  useHotkey("ArrowRight", () => onNext?.(), { enabled, meta: { name: "Next dua" } });

  const resize = (next = scale) => {
    setScale(next);
    setTextScale(next);
  };

  return (
    <Dialog onOpenChange={(next) => next || onClose()} open>
      <DialogContent className="inset-0 grid h-dvh max-h-none max-w-none translate-x-0 translate-y-0 grid-cols-1 grid-rows-[auto_auto_minmax(0,1fr)_auto] overflow-hidden border-0 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-none sm:max-w-none">
        <div className="mx-auto flex h-11 w-fit max-w-full border bg-card shadow-md *:min-w-0 *:shrink">
          <Button
            aria-label="Smaller text"
            disabled={!smaller}
            focusableWhenDisabled
            onClick={() => resize(smaller)}
            size="icon"
            variant="segment"
          >
            A−
          </Button>
          <Button
            aria-label="Larger text"
            disabled={!larger}
            focusableWhenDisabled
            onClick={() => resize(larger)}
            size="icon"
            variant="segment"
          >
            A+
          </Button>
          <Button
            aria-label="Switch light or dark"
            onClick={toggleTheme}
            size="icon"
            variant="segment"
          >
            <CircleHalfIcon />
          </Button>
          <FavoriteButton dua={dua} favorite={favorite} />
          <PinButton dua={dua} pinned={pinned} />
          <Button
            aria-label="Copy text"
            onClick={() =>
              copy(
                [dua.title, dua.arabic, dua.translation, dua.notes, dua.source]
                  .filter(Boolean)
                  .join("\n\n"),
                "Dua copied",
              )
            }
            size="icon"
            variant="segment"
          >
            <CopyIcon />
          </Button>
          <Button aria-label="Share link" onClick={() => share(dua)} size="icon" variant="segment">
            <ShareNetworkIcon />
          </Button>
          <Button
            aria-label="Share as an image"
            onClick={() => setPicturing(true)}
            size="icon"
            variant="segment"
          >
            <ImageIcon />
          </Button>
        </div>
        {picturing ? <DuaImageDialog dua={dua} onClose={() => setPicturing(false)} /> : null}
        <span className="sr-only" role="status">
          {dua.title}
        </span>
        {/* Keyed so the next dua starts at its top. */}
        <div
          aria-label={dua.title}
          className="overflow-y-auto overscroll-contain"
          id="reading"
          key={dua.id}
          role="region"
          tabIndex={0}
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-6 px-1 py-4">
            <DuaStatus className="border border-b-0" dua={dua} onCheck={onCheck} />
            <DialogTitle className="text-4xl/none">{dua.title}</DialogTitle>
            <p
              className="type-quran text-[length:calc(2.25rem*var(--reading-scale))]/[2.4] whitespace-pre-line"
              dir="rtl"
              lang="ar"
            >
              {dua.arabic}
            </p>
            {dua.translation || dua.notes || dua.source ? <Separator /> : null}
            {dua.translation ? (
              <p className="text-[length:calc(1.125rem*var(--reading-scale))]/relaxed wrap-anywhere whitespace-pre-line">
                {dua.translation}
              </p>
            ) : null}
            {dua.notes ? (
              <p className="text-[length:calc(1rem*var(--reading-scale))]/relaxed wrap-anywhere whitespace-pre-line">
                {dua.notes}
              </p>
            ) : null}
            {dua.source ? <DuaSource source={dua.source} /> : null}
            <DuaTags onTag={onTag} tags={dua.tags} />
          </div>
        </div>
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3 pr-1.5">
          <Button
            aria-label="Previous dua"
            className="size-14"
            disabled={!onPrevious}
            focusableWhenDisabled
            onClick={onPrevious}
            size="icon"
            variant="secondary"
          >
            <CaretLeftIcon />
          </Button>
          {onFinished ? <RoutineCounter dua={dua} key={dua.id} onFinished={onFinished} /> : null}
          {!onFinished && dua.repeat > 1 ? <Counter key={dua.id} target={dua.repeat} /> : null}
          <Button
            aria-label="Next dua"
            className="size-14"
            disabled={!onNext}
            focusableWhenDisabled
            onClick={onNext}
            size="icon"
            variant="secondary"
          >
            <CaretRightIcon />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
