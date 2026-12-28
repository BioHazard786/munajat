import {
  BookOpenIcon,
  CircleHalfIcon,
  CommandIcon,
  PlusIcon,
  SignInIcon,
  SignOutIcon,
  FolderIcon,
  TagIcon,
} from "@phosphor-icons/react";
import { useFormatForDisplay, useHotkey } from "@tanstack/react-hotkeys";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import type { Dua } from "@/db/schema";
import { authClient } from "@/lib/auth-client";
import { toggleTheme } from "@/lib/display";
import { matches, searchableText } from "@/lib/search";

const HOTKEY = "Mod+K";

const filter = (_value: string, search: string, keywords: string[] = []) =>
  matches(keywords.join(" "), search) ? 1 : 0;

export const CommandPalette = ({
  categories,
  duas,
  onAdd,
  onCategory,
  onJump,
  onTag,
  signedIn,
  tags,
}: {
  categories: string[];
  duas: Dua[];
  /** Missing when adding isn't possible: not the owner, or offline. */
  onAdd?: () => void;
  onCategory: (category: string) => void;
  onJump: (id: string) => void;
  onTag: (tag: string) => void;
  signedIn: boolean;
  tags: string[];
}) => {
  const navigate = useNavigate();
  const formatForDisplay = useFormatForDisplay();
  const [open, setOpen] = useState(false);
  useHotkey(HOTKEY, () => setOpen(!open), { meta: { name: "Commands" } });

  const run = (action: () => unknown) => () => {
    setOpen(false);
    action();
  };

  return (
    <>
      <Button aria-label="Open commands" onClick={() => setOpen(true)} variant="segment">
        <CommandIcon />
        <Kbd className="hidden sm:inline-flex">{formatForDisplay(HOTKEY)}</Kbd>
      </Button>
      <CommandDialog
        className="sm:max-w-xl"
        description="Jump to a dua, filter by category or tag, or run a command."
        onOpenChange={setOpen}
        open={open}
        title="Commands"
      >
        <Command filter={filter}>
          <CommandInput placeholder="Jump to a dua category or tag…" />
          <CommandList>
            <CommandEmpty>Nothing found.</CommandEmpty>
            <CommandGroup heading="Actions">
              {onAdd ? (
                <CommandItem keywords={["add new dua"]} onSelect={run(onAdd)} value="add">
                  <PlusIcon />
                  Add dua
                </CommandItem>
              ) : null}
              <CommandItem
                keywords={["switch light or dark mode theme night"]}
                onSelect={run(toggleTheme)}
                value="theme"
              >
                <CircleHalfIcon />
                Switch light or dark
              </CommandItem>
              {signedIn ? (
                <CommandItem
                  keywords={["sign out log out"]}
                  onSelect={run(() => authClient.signOut())}
                  value="sign-out"
                >
                  <SignOutIcon />
                  Sign out
                </CommandItem>
              ) : (
                <CommandItem
                  keywords={["owner sign in log in"]}
                  onSelect={run(() => navigate({ to: "/login" }))}
                  value="sign-in"
                >
                  <SignInIcon />
                  Owner sign in
                </CommandItem>
              )}
            </CommandGroup>
            {duas.length > 0 ? (
              <CommandGroup heading="Duas">
                {duas.map((dua) => (
                  <CommandItem
                    key={dua.id}
                    keywords={[searchableText(dua)]}
                    onSelect={run(() => onJump(dua.id))}
                    value={dua.id}
                  >
                    <BookOpenIcon />
                    <span className="truncate">{dua.title}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {categories.length > 0 ? (
              <CommandGroup heading="Categories">
                {categories.map((category) => (
                  <CommandItem
                    key={category}
                    keywords={[category]}
                    onSelect={run(() => onCategory(category))}
                    value={`category-${category}`}
                  >
                    <FolderIcon />
                    <span className="truncate">{category}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
            {tags.length > 0 ? (
              <CommandGroup heading="Tags">
                {tags.map((tag) => (
                  <CommandItem
                    key={tag}
                    keywords={[tag]}
                    onSelect={run(() => onTag(tag))}
                    value={`tag-${tag}`}
                  >
                    <TagIcon />
                    <span className="truncate">{tag}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ) : null}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
};
