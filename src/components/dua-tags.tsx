import { cn } from "cn";

import { badgeVariants } from "@/components/ui/badge";

/** Each tag opens the list of duas that share it. */
export const DuaTags = ({ onTag, tags }: { onTag: (tag: string) => void; tags: string[] }) =>
  tags.length > 0 ? (
    <ul aria-label="Tags" className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <li className="min-w-0" key={tag}>
          <button
            className={cn(badgeVariants({ variant: "outline" }), "relative z-10 max-w-full")}
            onClick={() => onTag(tag)}
            type="button"
          >
            <span className="truncate">{tag}</span>
          </button>
        </li>
      ))}
    </ul>
  ) : null;
