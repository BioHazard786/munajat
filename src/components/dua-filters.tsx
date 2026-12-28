import { FunnelIcon, XIcon } from "@phosphor-icons/react";

import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Sort } from "@/lib/search";

interface Filters {
  category: string;
  sort: Sort;
  tag: string;
}

const SORT_ITEMS = [
  { label: "Newest first", value: "newest" },
  { label: "Oldest first", value: "oldest" },
  { label: "Title A–Z", value: "title" },
] satisfies { label: string; value: Sort }[];

const withAll = (label: string, values: string[]) => [
  { label, value: "" },
  ...values.map((value) => ({ label: value, value })),
];

const FilterSelect = <Value extends string>({
  id,
  items,
  label,
  onChange,
  value,
}: {
  id: string;
  items: { label: string; value: Value }[];
  label: string;
  onChange: (value: Value) => void;
  value: Value;
}) => (
  <Field>
    <FieldLabel htmlFor={id}>{label}</FieldLabel>
    <Select items={items} onValueChange={(next) => next !== null && onChange(next)} value={value}>
      <SelectTrigger className="w-full" id={id}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false}>
        <SelectGroup>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectGroup>
      </SelectContent>
    </Select>
  </Field>
);

/** One button for category, tag and order. */
export const FilterButton = ({
  categories,
  filters,
  onChange,
  tags,
}: {
  categories: string[];
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  tags: string[];
}) => (
  <Popover>
    <PopoverTrigger
      render={
        <Button aria-label="Filter and sort" className="max-sm:px-3" variant="secondary">
          <FunnelIcon weight={filters.category || filters.tag ? "fill" : "regular"} />
          <span className="max-sm:hidden">Filter</span>
        </Button>
      }
    />
    <PopoverContent align="end">
      <PopoverTitle className="sr-only">Filter and sort</PopoverTitle>
      <FilterSelect
        id="filter-category"
        items={withAll("All categories", categories)}
        label="Category"
        onChange={(category) => onChange({ category })}
        value={filters.category}
      />
      {tags.length > 0 ? (
        <FilterSelect
          id="filter-tag"
          items={withAll("All tags", tags)}
          label="Tag"
          onChange={(tag) => onChange({ tag })}
          value={filters.tag}
        />
      ) : null}
      <FilterSelect
        id="filter-sort"
        items={SORT_ITEMS}
        label="Order"
        onChange={(sort) => onChange({ sort })}
        value={filters.sort}
      />
    </PopoverContent>
  </Popover>
);

/** What the list is narrowed to. Pressing one removes it. */
export const ActiveFilters = ({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
}) =>
  (["category", "tag"] as const).map((name) =>
    filters[name] ? (
      <Button
        aria-label={`Remove filter ${filters[name]}`}
        className="max-w-full min-w-0"
        key={name}
        onClick={() => onChange({ [name]: "" })}
        variant="outline"
      >
        <span className="truncate">{filters[name]}</span>
        <XIcon data-icon="inline-end" />
      </Button>
    ) : null,
  );
