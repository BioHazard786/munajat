import { parseSource } from "@/lib/source";

/** Each reference is its own link, because full links are long and site names repeat. */
export const DuaSource = ({ source }: { source: string }) => (
  <ul aria-label="Sources" className="flex flex-wrap gap-2 type-label">
    {parseSource(source).map(({ text, url }, index, { length }) => (
      <li className="min-w-0 wrap-anywhere" key={index}>
        {url ? (
          <a
            className="relative z-10 underline decoration-1 underline-offset-4 hover:decoration-2"
            href={url}
            rel="noreferrer"
            target="_blank"
          >
            {text}
          </a>
        ) : (
          text
        )}
        {index < length - 1 ? (
          <span aria-hidden className="ml-2">
            ·
          </span>
        ) : null}
      </li>
    ))}
  </ul>
);
