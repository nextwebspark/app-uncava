import { keepPreviousData, useQuery, type QueryKey } from "@tanstack/react-query";
import { useState } from "react";
import { Field, Input, Spinner } from "../../../components/ui";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { searchCompanies } from "../../strategy/api/companiesApi";
import type { CompanySuggestion } from "../../strategy/api/types";
import { useDebouncedValue } from "../../../lib/useComboboxList";
import {
  companyLocation,
  pickedCompanyLogo,
  pickedCompanyName,
  type CompanyPick,
} from "../lib/companyPick";
import { unitsWording } from "../wording";

/** How many characters the box waits for before it asks the universe anything. */
const MIN_QUERY_LENGTH = 2;

/** Which endpoint answers the typeahead — signup reads the universe before any workspace exists. */
export interface CompanySearchSource {
  key: (query: string) => QueryKey;
  search: (query: string, signal: AbortSignal) => Promise<CompanySuggestion[]>;
}

// Not COMPANY_SEARCH_KEY: Strategy's readers cache the `{ companies }` page there and this source caches
// the bare list, so a shared key handed one of them the other's shape.
export const COMPANY_PICKER_SEARCH_KEY = (query: string) => ["companySearchList", query] as const;

const WORKSPACE_COMPANY_SEARCH: CompanySearchSource = {
  key: COMPANY_PICKER_SEARCH_KEY,
  search: (query, signal) => searchCompanies(query, undefined, signal).then((page) => page.companies),
};

/**
 * The firm's own company, over `/companies/search` or the `source` given. A company the market lacks is taken by the
 * name typed, offered only once the search has settled.
 */
export function CompanyPicker({
  pick,
  onPick,
  error,
  autoFocus,
  label = "Company",
  source = WORKSPACE_COMPANY_SEARCH,
}: {
  pick: CompanyPick | null;
  onPick: (pick: CompanyPick | null) => void;
  /** A refusal the caller owns — "nothing picked yet". Rendered by `Field`, like every other error. */
  error?: string;
  autoFocus?: boolean;
  label?: string;
  source?: CompanySearchSource;
}) {
  const [query, setQuery] = useState("");
  const trimmed = query.trim();
  const debounced = useDebouncedValue(trimmed);

  // The same shared universe reader the Strategy pickers use — a non-empty query name-matches, so
  // sectors/order are inert here, and the result shares one cache entry with those pickers.
  //
  // The signal is not optional politeness: typeahead is `company_name ILIKE '%…%'` over 71,822 rows,
  // which no index can serve, so an abandoned keystroke left running is a full scan nobody awaits.
  const { data, isFetching, isError } = useQuery({
    queryKey: source.key(debounced),
    queryFn: ({ signal }): Promise<CompanySuggestion[]> => source.search(debounced, signal),
    enabled: pick === null && debounced.length >= MIN_QUERY_LENGTH,
    placeholderData: keepPreviousData,
  });
  const hits = data ?? [];

  // "Answered" is its own condition, never inferred from `!isFetching`: inside the debounce window the
  // query has not started, so a query of its own would otherwise read as a search that found nothing.
  const isSettled = debounced === trimmed;
  const isAnswered = isSettled && !isFetching && !isError;

  if (pick) {
    return (
      <div className="mb-4 flex items-center gap-2.5 rounded-lg border border-u-border bg-u-raised px-3 py-2.5">
        <CompanyLogo name={pickedCompanyName(pick)} logo={pickedCompanyLogo(pick)} size={28} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-semibold text-u-text">
            {pickedCompanyName(pick)}
          </span>
          <span className="block truncate font-mono text-[11px] text-u-text3">
            {pick.source === "universe" ? companyLocation(pick.company) || "—" : "new company record"}
          </span>
          {pick.source === "universe" && pick.company.industry && (
            <span className="block truncate font-mono text-[10px] text-u-text3">
              {pick.company.industry}
            </span>
          )}
        </span>
        <button
          type="button"
          onClick={() => onPick(null)}
          className="font-mono text-[11px] text-u-accent hover:underline"
        >
          Change
        </button>
      </div>
    );
  }

  return (
    <>
      <Field label={label} error={error}>
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          invalid={!!error}
          placeholder="Search company database…"
          autoFocus={autoFocus}
        />
      </Field>

      {trimmed.length < MIN_QUERY_LENGTH ? (
        <p className="font-mono text-[11.5px] text-u-text3">
          {unitsWording.text("companyPicker.typeAtLeastCharactersTo", {
            min: MIN_QUERY_LENGTH,
          })}
        </p>
      ) : (
        <div className="max-h-[280px] overflow-y-auto rounded-lg border border-u-border">
          {isFetching && (
            <div className="flex items-center gap-2 px-3 py-3 font-mono text-[11.5px] text-u-text3">
              <Spinner /> Searching…
            </div>
          )}
          {!isFetching &&
            hits.map((hit) => (
              <SuggestionRow
                key={hit.apolloAccountId}
                company={hit}
                onSelect={() => onPick({ source: "universe", company: hit })}
              />
            ))}
          {/* A refused read is not an empty universe. Saying "no company found" over a failure sends
              the user straight to the escape hatch to file a duplicate of a company Apollo holds —
              which is the exact bug this picker exists to close. */}
          {isError && (
            <p role="alert" className="px-3 py-3 font-mono text-[11.5px] text-u-offlimits">
              {unitsWording.text("companyPicker.couldntReachTheCompanyDatabase")}
            </p>
          )}
          {isAnswered && hits.length === 0 && (
            <p className="px-3 py-3 font-mono text-[11.5px] text-u-text3">
              {unitsWording.text("companyPicker.noCompanyFoundFor", {
                query: debounced,
              })}
            </p>
          )}
          {/* The add-a-company escape hatch waits for the search to settle, so it never sits under the
              "Searching…" spinner as a second, competing action. */}
          {!isFetching && (
            <button
              type="button"
              onClick={() => onPick({ source: "custom", name: trimmed, domain: "", hqCountry: "" })}
              className="flex w-full items-center gap-1.5 px-3 py-2.5 text-left font-mono text-[11.5px] text-u-accent hover:bg-u-raised"
            >
              ＋ None of these — add “{trimmed}” as a new company
            </button>
          )}
        </div>
      )}
    </>
  );
}

/** One row of the universe: the mark, the name, where it is, and what it does — in that order of weight. */
function SuggestionRow({ company, onSelect }: { company: CompanySuggestion; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-center gap-2.5 border-b border-u-border px-3 py-2.5 text-left last:border-0 hover:bg-u-raised"
    >
      <CompanyLogo name={company.companyName} logo={company.logoUrl} size={28} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-u-text">
          {company.companyName}
        </span>
        <span className="block truncate font-mono text-[11px] text-u-text3">
          {companyLocation(company) || "—"}
        </span>
        {company.industry && (
          <span className="block truncate font-mono text-[10px] text-u-text3">{company.industry}</span>
        )}
      </span>
      <span className="font-mono text-[11px] text-u-accent">Select →</span>
    </button>
  );
}
