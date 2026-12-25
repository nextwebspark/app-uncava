import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Field, Input, Spinner } from "../../../components/ui";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { useDebouncedValue } from "../../../lib/useComboboxList";
import { COMPANY_PICKER_SEARCH_KEY } from "../../clients/components/CompanyPicker";
import { companyLocation } from "../../clients/lib/companyPick";
import { searchCompanies } from "../../strategy/api/companiesApi";
import type { CompanySuggestion } from "../../strategy/api/types";
import type { CompanyRow } from "../api/types";
import { RELATIONSHIPS } from "../lib/companyLabels";
import { companyDirectoryWording } from "../wording";

const MIN_QUERY_LENGTH = 2;
const HELD_SHOWN = 4;

/**
 * Add company's search: the companies already here first, to be opened rather than added twice, then the company
 * database, then the way to type one in. That last is offered only once the search has answered.
 */
export function CompanySearch({
  companies,
  initialQuery,
  onPick,
  onOpenHeld,
  onByHand,
}: {
  companies: readonly CompanyRow[];
  initialQuery: string;
  onPick: (company: CompanySuggestion) => void;
  onOpenHeld: (companyId: string) => void;
  onByHand: (name: string) => void;
}) {
  const [query, setQuery] = useState(initialQuery);
  const trimmed = query.trim();
  const settled = useDebouncedValue(trimmed);
  const longEnough = trimmed.length >= MIN_QUERY_LENGTH;
  const search = useQuery({
    queryKey: COMPANY_PICKER_SEARCH_KEY(settled),
    queryFn: ({ signal }): Promise<CompanySuggestion[]> => searchCompanies(settled, undefined, signal).then((page) => page.companies),
    enabled: settled.length >= MIN_QUERY_LENGTH,
    placeholderData: keepPreviousData,
  });
  // Inside the debounce window the query has not started, and must not read as one that found nothing.
  const waiting = longEnough && (settled !== trimmed || search.isFetching);
  const hits = waiting || !search.data ? [] : search.data;
  const held = heldAmong(companies, trimmed, hits);
  const offered = hits.filter((hit) => !held.some((company) => isSameCompany(company, hit)));

  return (
    <>
      <Field label="Company">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by name or website"
          autoFocus
        />
      </Field>
      {!longEnough ? (
        <p className="mb-4 text-note text-u-text3">
          {companyDirectoryWording.text("addCompany.typeAtLeast", { min: MIN_QUERY_LENGTH })}
        </p>
      ) : (
        <ul className="mb-4 max-h-[300px] divide-y divide-u-border overflow-y-auto rounded-u-control border border-u-border">
          {held.map((company) => (
            <li key={company.id} className="flex items-center gap-2.5 px-3 py-2.5">
              <CompanyLogo name={company.name} logo={company.logoUrl} size={28} />
              <CompanyLines
                name={company.name}
                context={[company.industry, company.city ?? company.country]}
                standing={`Already here · ${company.archivedAt ? "Archived" : RELATIONSHIPS[company.relationship].label}`}
              />
              <Button variant="secondary" size="xs" aria-label={`Open ${company.name}`} onClick={() => onOpenHeld(company.id)}>
                Open
              </Button>
            </li>
          ))}
          {waiting && (
            <li className="flex items-center gap-2 px-3 py-3 text-note text-u-text3">
              <Spinner /> Searching…
            </li>
          )}
          {offered.map((hit) => (
            <li key={hit.apolloAccountId}>
              <button
                type="button"
                onClick={() => onPick(hit)}
                className="flex w-full items-center gap-2.5 px-3 py-2.5 text-start hover:bg-u-raised"
              >
                <CompanyLogo name={hit.companyName} logo={hit.logoUrl} size={28} />
                <CompanyLines
                  name={hit.companyName}
                  context={[
                    hit.industry,
                    companyLocation(hit),
                    hit.numEmployees ? `${hit.numEmployees.toLocaleString()} staff` : null,
                  ]}
                />
              </button>
            </li>
          ))}
          {!waiting && search.isError && (
            <li role="alert" className="px-3 py-2.5 text-note text-u-offlimits">
              {companyDirectoryWording.text("addCompany.couldntSearch")}
            </li>
          )}
          {!waiting && !search.isError && held.length + offered.length === 0 && (
            <li className="px-3 py-2.5 text-note text-u-text3">{companyDirectoryWording.text("addCompany.couldntFindIt")}</li>
          )}
          {!waiting && (
            <li>
              <button
                type="button"
                onClick={() => onByHand(trimmed)}
                className="w-full px-3 py-2.5 text-start text-note font-medium text-u-accent hover:bg-u-raised"
              >
                Add “{trimmed}” by hand
              </button>
            </li>
          )}
        </ul>
      )}
    </>
  );
}

function CompanyLines({ name, context, standing }: { name: string; context: (string | null)[]; standing?: string }) {
  const line = context.filter(Boolean).join(" · ");
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-body font-semibold text-u-text">{name}</span>
      <span className="block truncate text-meta text-u-text3">
        {line}
        {standing && (
          <>
            {line && " · "}
            <span className="font-medium text-u-text">{standing}</span>
          </>
        )}
      </span>
    </span>
  );
}

function isSameCompany(company: CompanyRow, hit: CompanySuggestion): boolean {
  return (
    company.apolloAccountId === hit.apolloAccountId || company.name.toLowerCase() === hit.companyName.trim().toLowerCase()
  );
}

/** Ours by the name typed, and ours by what the search found: one renamed since it was picked answers to neither name. */
function heldAmong(companies: readonly CompanyRow[], query: string, hits: readonly CompanySuggestion[]): CompanyRow[] {
  if (query.length < MIN_QUERY_LENGTH) return [];
  const needle = query.toLowerCase();
  return companies
    .filter(
      (company) =>
        company.name.toLowerCase().includes(needle) ||
        company.domain?.includes(needle) ||
        hits.some((hit) => isSameCompany(company, hit)),
    )
    .slice(0, HELD_SHOWN);
}
