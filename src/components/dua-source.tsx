/** Links in a source become clickable, shown by site name because full links are long. */
export const DuaSource = ({ source }: { source: string }) => (
  <p className="type-label wrap-anywhere">
    {source.split(/(https?:\/\/\S+)/u).map((part) =>
      URL.canParse(part) && /^https?:/u.test(part) ? (
        <a
          className="relative z-10 underline underline-offset-4"
          href={part}
          key={part}
          rel="noreferrer"
          target="_blank"
        >
          {new URL(part).hostname.replace(/^www\./u, "")}
        </a>
      ) : (
        part
      ),
    )}
  </p>
);
