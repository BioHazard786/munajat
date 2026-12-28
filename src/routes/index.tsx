import {
  CloudSlashIcon,
  InfoIcon,
  MagnifyingGlassIcon,
  PlayIcon,
  PlusIcon,
  SealCheckIcon,
  StarIcon,
} from "@phosphor-icons/react";
import { useHotkey } from "@tanstack/react-hotkeys";
import {
  createFileRoute,
  stripSearchParams,
  useCanGoBack,
  useRouter,
} from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useLiveQuery } from "dexie-react-hooks";
import { Fragment, useRef, useState } from "react";
import { z } from "zod";

import { CommandPalette } from "@/components/command-palette";
import { DeleteDialog } from "@/components/delete-dialog";
import { DuaCard, duaElementId } from "@/components/dua-card";
import { ActiveFilters, FilterButton } from "@/components/dua-filters";
import { DuaForm } from "@/components/dua-form";
import { EditReviewDialog } from "@/components/edit-review-dialog";
import { ReadingView } from "@/components/reading-view";
import { SiteHeader } from "@/components/site-header";
import { TitleBar } from "@/components/title-bar";
import { Alert, AlertAction, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { Kbd } from "@/components/ui/kbd";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import type { Dua } from "@/db/schema";
import { authClient } from "@/lib/auth-client";
import { realChanges } from "@/lib/dua-edit";
import { markChecked } from "@/lib/duas";
import { localDb, markedIds, progressToday, putLocal } from "@/lib/local-db";
import { nextUnfinished } from "@/lib/routine";
import { filterDuas, type Sort, SORTS } from "@/lib/search";
import { useOnline } from "@/lib/use-online";
import { useSync } from "@/lib/use-sync";

const defaults = {
  category: "",
  dua: "",
  favorites: false,
  q: "",
  routine: false,
  sort: "newest" as Sort,
  tag: "",
};

export const Route = createFileRoute("/")({
  component: Home,
  search: { middlewares: [stripSearchParams(defaults)] },
  // Coerced because the router parses `?q=2713` as a number.
  validateSearch: z.object({
    category: z.coerce.string().default(defaults.category),
    /** The dua open in the reading view. Shared links use this too. */
    dua: z.coerce.string().default(defaults.dua),
    favorites: z.boolean().default(defaults.favorites).catch(defaults.favorites),
    q: z.coerce.string().default(defaults.q),
    /** Reading the list in order, counting each dua and moving on by itself. */
    routine: z.boolean().default(defaults.routine).catch(defaults.routine),
    sort: z.enum(SORTS).default(defaults.sort).catch(defaults.sort),
    tag: z.coerce.string().default(defaults.tag),
  }),
});

function Home() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const canGoBack = useCanGoBack();
  const online = useOnline();
  const { data: session } = authClient.useSession();
  const syncStatus = useSync(Boolean(session));
  const duas = useLiveQuery(() => localDb.duas.toArray());
  const favoriteIds = useLiveQuery(() => markedIds("favorites"));
  const pinIds = useLiveQuery(() => markedIds("pins"));
  const progress = useLiveQuery(progressToday);
  const check = useServerFn(markChecked);
  // Typing filters from local state; the URL follows, so the cursor never jumps.
  const [q, setQ] = useState(search.q);
  const [form, setForm] = useState<{ dua?: Dua; key: string; open: boolean }>();
  const [deleting, setDeleting] = useState<Dua>();
  const [reviewingId, setReviewingId] = useState<string>();
  const searchInput = useRef<HTMLInputElement>(null);

  const canEdit = Boolean(session) && online;
  // Looked up in all duas, so removing its star doesn't close it.
  const reading = duas?.find((dua) => dua.id === search.dua);
  // Looked up each time, so the dialog shows an edit that changes while it is open.
  const reviewing = duas?.find((dua) => dua.id === reviewingId);
  const openForm = (dua?: Dua) => setForm({ dua, key: crypto.randomUUID(), open: true });

  useHotkey("/", () => searchInput.current?.focus(), {
    enabled: !reading,
    meta: { name: "Search" },
  });
  useHotkey("N", () => openForm(), {
    enabled: canEdit && !form?.open && !deleting && !reviewing && !reading,
    meta: { name: "Add dua" },
  });

  const changeFilters = (change: Partial<Pick<typeof search, "category" | "sort" | "tag">>) =>
    navigate({ search: (prev) => ({ ...prev, ...change }) });
  const changeQuery = (value: string) => {
    setQ(value);
    void navigate({ replace: true, search: (prev) => ({ ...prev, dua: "", q: value }) });
  };
  const showCategory = (category: string) => {
    setQ("");
    void navigate({ search: ({ sort }) => ({ ...defaults, category, sort }) });
  };
  const showTag = (tag: string) => {
    setQ("");
    void navigate({ search: ({ sort }) => ({ ...defaults, sort, tag }) });
  };
  const jumpTo = async (id: string) => {
    setQ("");
    await navigate({ replace: true, search: ({ sort }) => ({ ...defaults, sort }) });
    // Wait for the closing palette to hand focus back before moving it to the card.
    setTimeout(() => {
      const card = document.querySelector<HTMLElement>(`#${duaElementId(id)}`);
      card?.scrollIntoView();
      card?.focus({ preventScroll: true });
    }, 150);
  };
  const readInstead = (dua: Pick<Dua, "id">) =>
    navigate({ replace: true, resetScroll: false, search: (prev) => ({ ...prev, dua: dua.id }) });
  const stopReading = () => {
    if (canGoBack) {
      router.history.back();
    } else {
      // Opened from a shared link, so there is no list to go back to.
      void navigate({ replace: true, search: (prev) => ({ ...prev, dua: "", routine: false }) });
    }
  };

  const categories = [...new Set(duas?.map((dua) => dua.category))].toSorted((a, b) =>
    a.localeCompare(b),
  );
  const tags = [...new Set(duas?.flatMap((dua) => dua.tags))].toSorted((a, b) =>
    a.localeCompare(b),
  );
  const favorites = new Set(favoriteIds);
  const pins = new Set(pinIds);
  const matching = filterDuas(
    (duas ?? []).filter((dua) => !search.favorites || favorites.has(dua.id)),
    { ...search, q },
  );
  const pinned = matching.filter((dua) => pins.has(dua.id));
  const visible = [...pinned, ...matching.filter((dua) => !pins.has(dua.id))];
  const position = visible.findIndex((dua) => dua.id === search.dua);
  const previous = visible[position - 1];
  const next = position === -1 ? undefined : visible[position + 1];
  const unchecked = (duas ?? []).filter(
    (dua) => dua.needsCheck || realChanges(dua, dua.pendingEdit),
  );
  const started = visible.some((dua) => progress?.get(dua.id));

  // Both read the saved counts again, because the ones on screen may be from before midnight.
  const startRoutine = async () => {
    const unfinished = nextUnfinished(visible, await progressToday());
    if (!unfinished) {
      await localDb.progress.bulkDelete(visible.map((dua) => dua.id));
    }
    const first = unfinished ?? visible[0];
    if (first) {
      await navigate({
        resetScroll: false,
        search: (prev) => ({ ...prev, dua: first.id, routine: true }),
      });
    }
  };
  const continueRoutine = async () => {
    const unfinished = nextUnfinished(visible, await progressToday(), search.dua);
    if (unfinished) {
      await readInstead(unfinished);
    } else {
      toast.add({ title: "Routine finished", type: "success" });
      stopReading();
    }
  };
  const approve = async (dua: Dua) => {
    try {
      await putLocal(await check({ data: { id: dua.id } }));
      toast.add({ title: "Marked as checked", type: "success" });
      // The button that had focus is gone.
      document
        .querySelector<HTMLElement>(reading ? "#reading" : `#${duaElementId(dua.id)}`)
        ?.focus();
    } catch (error) {
      toast.add({
        description: error instanceof Error ? error.message : undefined,
        title: "Not marked as checked",
        type: "error",
      });
    }
  };
  const firstLoad =
    duas === undefined ||
    favoriteIds === undefined ||
    pinIds === undefined ||
    (duas.length === 0 && syncStatus === "syncing");

  return (
    <>
      <div aria-hidden className="absolute inset-x-0 top-0 -z-10 h-72 border-b bg-sky sm:h-104" />
      <SiteHeader
        signedIn={Boolean(session)}
        start={
          <CommandPalette
            categories={categories}
            duas={duas ?? []}
            onAdd={canEdit ? openForm : undefined}
            onCategory={showCategory}
            onJump={jumpTo}
            onTag={showTag}
            signedIn={Boolean(session)}
            tags={tags}
          />
        }
      >
        {session ? (
          <Button
            className="bg-primary text-primary-foreground hover:bg-[#ff8ba6]"
            disabled={!online}
            onClick={() => openForm()}
            variant="segment"
          >
            <PlusIcon data-icon="inline-start" />
            Add dua
          </Button>
        ) : null}
      </SiteHeader>
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-12 sm:gap-8 sm:px-6">
        <div className="mb-2 flex h-57 items-center justify-between gap-8 sm:h-89">
          <div className="flex max-w-lg flex-col gap-4">
            <h1 className="type-hero">
              Duas to keep <em>close</em>
            </h1>
            <p className="font-heading text-xl/tight sm:text-2xl/tight">
              Read them any time, with or without a connection.
            </p>
          </div>
          <Card aria-hidden className="hidden w-96 shrink-0 md:flex">
            <TitleBar className="[--mark:var(--primary)]" label="Munajat" striped />
            <p className="py-4 text-center type-quran text-7xl/[1.9]" dir="rtl" lang="ar">
              مناجاة
            </p>
          </Card>
        </div>

        {!online || syncStatus === "failed" ? (
          <Alert role="status">
            <CloudSlashIcon />
            <AlertTitle>
              {online
                ? "Couldn’t refresh. Showing the duas saved on this device."
                : "You’re offline. Showing the duas saved on this device."}
            </AlertTitle>
          </Alert>
        ) : null}

        {search.dua && !reading && !firstLoad && syncStatus !== "syncing" ? (
          <Alert role="status">
            <InfoIcon />
            <AlertTitle>
              That dua isn’t available. It may have been deleted, or not saved on this device yet.
            </AlertTitle>
          </Alert>
        ) : null}

        {canEdit && unchecked[0] ? (
          <Alert role="status">
            <SealCheckIcon />
            <AlertTitle>
              {unchecked.length === 1
                ? "1 dua needs checking."
                : `${unchecked.length} duas need checking.`}
            </AlertTitle>
            <AlertAction>
              <Button
                onClick={() => unchecked[0] && jumpTo(unchecked[0].id)}
                size="xs"
                variant="ghost"
              >
                Show
              </Button>
            </AlertAction>
          </Alert>
        ) : null}

        <search className="flex items-center gap-3 sm:gap-4">
          <InputGroup className="flex-1 shadow-md">
            <InputGroupInput
              aria-label="Search duas"
              autoComplete="off"
              dir="auto"
              onChange={(event) => changeQuery(event.target.value)}
              placeholder="English or Arabic…"
              ref={searchInput}
              type="search"
              value={q}
            />
            <InputGroupAddon>
              <MagnifyingGlassIcon />
            </InputGroupAddon>
            <InputGroupAddon align="inline-end" className="hidden sm:flex">
              <Kbd>/</Kbd>
            </InputGroupAddon>
          </InputGroup>
          <FilterButton
            categories={categories}
            filters={search}
            onChange={changeFilters}
            tags={tags}
          />
          <Button
            aria-label="Favorites"
            aria-pressed={search.favorites}
            className="aria-pressed:bg-primary aria-pressed:text-primary-foreground max-sm:px-3"
            onClick={() =>
              navigate({ search: (prev) => ({ ...prev, favorites: !prev.favorites }) })
            }
            variant="secondary"
          >
            <StarIcon weight={search.favorites ? "fill" : "regular"} />
            <span className="max-sm:hidden">Favorites</span>
          </Button>
        </search>

        {search.category || search.tag || search.favorites ? (
          <div className="flex flex-wrap items-center gap-3 empty:hidden sm:gap-4">
            {visible.length > 0 && progress ? (
              <Button onClick={startRoutine}>
                <PlayIcon data-icon="inline-start" />
                {nextUnfinished(visible, progress)
                  ? started
                    ? "Continue routine"
                    : "Start routine"
                  : "Read again"}
              </Button>
            ) : null}
            <ActiveFilters filters={search} onChange={changeFilters} />
          </div>
        ) : null}

        {firstLoad ? (
          <div aria-label="Loading duas" className="grid gap-4 lg:grid-cols-2" role="status">
            <Skeleton className="h-72" />
            <Skeleton className="h-72" />
          </div>
        ) : null}

        {!firstLoad && visible.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>
                {duas.length === 0
                  ? "No duas yet"
                  : search.favorites && favorites.size === 0
                    ? "No favorites yet"
                    : "No duas match"}
              </EmptyTitle>
              <EmptyDescription>
                {duas.length > 0
                  ? search.favorites && favorites.size === 0
                    ? "Tap the star on a dua to keep it here."
                    : "Try fewer words, or another category or tag."
                  : syncStatus === "failed"
                    ? "Connect to the internet once to save the duas on this device."
                    : "Duas will appear here once they’re added."}
              </EmptyDescription>
            </EmptyHeader>
            {duas.length > 0 ? (
              <Button onClick={() => showCategory("")} variant="secondary">
                Show all duas
              </Button>
            ) : null}
          </Empty>
        ) : null}

        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
          {visible.map((dua, index) => (
            <Fragment key={dua.id}>
              {pinned.length > 0 && (index === 0 || index === pinned.length) ? (
                <h2 className="type-label lg:col-span-full">
                  {index === 0 ? "Pinned" : "Everything else"}
                </h2>
              ) : null}
              <DuaCard
                dua={dua}
                favorite={favorites.has(dua.id)}
                onCheck={canEdit ? () => approve(dua) : undefined}
                onDelete={canEdit ? () => setDeleting(dua) : undefined}
                onEdit={canEdit ? () => openForm(dua) : undefined}
                onReview={
                  canEdit && realChanges(dua, dua.pendingEdit)
                    ? () => setReviewingId(dua.id)
                    : undefined
                }
                onTag={showTag}
                pinned={pins.has(dua.id)}
              />
            </Fragment>
          ))}
        </div>

        {reading ? (
          <ReadingView
            dua={reading}
            favorite={favorites.has(reading.id)}
            onCheck={canEdit ? () => approve(reading) : undefined}
            onClose={stopReading}
            onFinished={search.routine ? continueRoutine : undefined}
            onNext={next && (() => readInstead(next))}
            onPrevious={previous && (() => readInstead(previous))}
            onTag={showTag}
            pinned={pins.has(reading.id)}
          />
        ) : null}
        {form ? (
          <DuaForm
            {...form}
            categories={categories}
            key={form.key}
            onClose={() => setForm({ ...form, open: false })}
          />
        ) : null}
        {reviewing ? (
          <EditReviewDialog dua={reviewing} onClose={() => setReviewingId(undefined)} />
        ) : null}
        {deleting ? <DeleteDialog dua={deleting} onClose={() => setDeleting(undefined)} /> : null}
      </main>
    </>
  );
}
