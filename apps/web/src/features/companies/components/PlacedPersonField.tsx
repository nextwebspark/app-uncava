import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Field, Input } from "../../../components/ui";
import { cn } from "../../../lib/cn";
import { useComboboxList, useDebouncedValue } from "../../../lib/useComboboxList";
import { listPool, POOL_PAGE_KEY } from "../../candidates/api/poolApi";
import { NO_POOL_FILTERS } from "../../candidates/lib/poolFilters";

const MIN_QUERY_LENGTH = 2;
const MATCHES_SHOWN = 6;

/** Somebody the workspace knows, or only the name typed: then a record is made for them. */
export interface PlacedPerson {
  personId: string | null;
  name: string;
}

export function PlacedPersonField({
  value,
  error,
  onChange,
}: {
  value: PlacedPerson;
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
  const people = searching ? (search.data?.people ?? []) : [];
  const list = useComboboxList({
    optionCount: people.length,
    onCommit: (index) => {
      const person = people[index];
      if (person) onChange({ personId: person.personId, name: person.fullName });
    },
    // The box is its own answer too, so Enter on a typed name must not take the person under it.
    autoHighlightFirst: false,
  });
  const open = list.open && people.length > 0;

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
          aria-label="Candidates"
          className="absolute inset-x-0 top-full z-20 -mt-3 max-h-56 overflow-auto rounded-u-control border border-u-border-strong bg-u-surface py-1 shadow-u-e3"
        >
          {people.map((person, index) => (
            <li
              key={person.personId}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === list.active}
              onMouseDown={(event) => list.commitFromPointer(event, index)}
              onMouseEnter={() => list.setActive(index)}
              className={cn("cursor-pointer px-3 py-1.5", index === list.active && "bg-u-raised")}
            >
              <span className="block truncate text-note font-medium text-u-text">{person.fullName}</span>
              <span className="block truncate text-meta text-u-text3">
                {[person.title, person.companyName].filter(Boolean).join(" · ") || "No role recorded"}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
