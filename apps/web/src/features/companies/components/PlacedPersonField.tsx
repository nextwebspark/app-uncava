import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Field, Input } from "../../../components/ui";
import { cn } from "../../../lib/cn";
import { useComboboxList, useDebouncedValue } from "../../../lib/useComboboxList";
import { listPool, POOL_PAGE_KEY } from "../../candidates/api/poolApi";
import type { PoolRow } from "../../candidates/api/types";
import { NO_POOL_FILTERS } from "../../candidates/lib/poolFilters";
import type { CompanyPerson } from "../api/types";

const MIN_QUERY_LENGTH = 2;
const MATCHES_SHOWN = 6;

/** Somebody the workspace knows, or only the name typed: then a record is made for them. */
export interface PlacedPerson {
  personId: string | null;
  name: string;
}

interface OfferedPerson extends PlacedPerson {
  personId: string;
  detail: string | null;
}

export function PlacedPersonField({
  value,
  people,
  error,
  onChange,
}: {
  value: PlacedPerson;
  /** Who the company already lists: offered first, since some are no candidate and the search would not find them. */
  people: readonly CompanyPerson[];
  error?: string;
  onChange: (person: PlacedPerson) => void;
}) {
  const listId = useId();
  const settled = useDebouncedValue(value.name.trim());
  const searching = value.personId === null && settled.length >= MIN_QUERY_LENGTH;
  const filters = { ...NO_POOL_FILTERS, q: settled };
  const search = useQuery({
    queryKey: POOL_PAGE_KEY(filters, 0, MATCHES_SHOWN),
    queryFn: ({ signal }) => listPool(filters, 0, MATCHES_SHOWN, signal),
    enabled: searching,
    placeholderData: keepPreviousData,
  });
  const offered = searching ? offeredFor(settled, people, search.data?.people ?? []) : [];
  const list = useComboboxList({
    optionCount: offered.length,
    onCommit: (index) => {
      const person = offered[index];
      if (person) onChange({ personId: person.personId, name: person.name });
    },
    // The box is its own answer too, so Enter on a typed name must not take the person under it.
    autoHighlightFirst: false,
  });
  const open = list.open && offered.length > 0;

  return (
    <div className="relative">
      <Field label="Person" error={error}>
        <Input
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && list.active >= 0 ? `${listId}-${list.active}` : undefined}
          value={value.name}
          maxLength={200}
          invalid={!!error}
          placeholder="Search candidates, or type a name"
          onChange={(event) => {
            onChange({ personId: null, name: event.target.value });
            list.setOpen(true);
          }}
          {...list.inputHandlers}
        />
      </Field>
      {open && (
        <ul
          id={listId}
          role="listbox"
          aria-label="People"
          className="absolute inset-x-0 top-full z-20 -mt-3 max-h-56 overflow-auto rounded-u-control border border-u-border-strong bg-u-surface py-1 shadow-u-e3"
        >
          {offered.map((person, index) => (
            <li
              key={person.personId}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === list.active}
              onMouseDown={(event) => list.commitFromPointer(event, index)}
              onMouseEnter={() => list.setActive(index)}
              className={cn("cursor-pointer px-3 py-1.5", index === list.active && "bg-u-raised")}
            >
              <span className="block truncate text-note font-medium text-u-text">{person.name}</span>
              <span className="block truncate text-meta text-u-text3">
                {person.detail || "No role recorded"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function offeredFor(
  query: string,
  here: readonly CompanyPerson[],
  candidates: readonly PoolRow[],
): OfferedPerson[] {
  const needle = query.toLowerCase();
  const listed = here.filter((person) => person.fullName.toLowerCase().includes(needle));
  const known = new Set(listed.map((person) => person.personId));
  return [
    ...listed.map(({ personId, fullName, title }) => ({ personId, name: fullName, detail: title })),
    ...candidates
      .filter((person) => !known.has(person.personId))
      .map(({ personId, fullName, title, companyName }) => ({
        personId,
        name: fullName,
        detail: [title, companyName].filter(Boolean).join(" · "),
      })),
  ].slice(0, MATCHES_SHOWN);
}
