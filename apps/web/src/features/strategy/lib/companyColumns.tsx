import { lazily } from "../../../lib/lazily";
import {
  columnOrderingFeature,
  columnPinningFeature,
  columnVisibilityFeature,
  createColumnHelper,
  rowSelectionFeature,
  rowSortingFeature,
  tableFeatures,
  type ColumnPinningState,
  type ColumnVisibilityState,
} from "@tanstack/react-table";
import { CompanyLink } from "../../../components/ui/CompanyLink";
import { CompanyLogo } from "../../../components/ui/CompanyLogo";
import { DataGridCell, type DataGridColumnLayout } from "../../../components/ui/DataGrid";
import { TruncatedText } from "../../../components/ui/TruncatedText";
import { Icon, ICONS } from "../../../components/layout/Icon";
import { NetworkMark } from "../../../components/ui/NetworkMark";
import { formatMoney, formatOptionalNumber, joined } from "../../../lib/format";
import type { CompanyResult, CompanySortField } from "../api/types";
import { strategyWording } from "../wording";

/**
 * No pagination, filtering or sorted row model: all three are the server's. Row selection is registered — keyed by
 * row id so a tick survives a page turn, and it owns the shift-click anchor.
 */
export const companyTableFeatures = tableFeatures({
  columnOrderingFeature,
  columnPinningFeature,
  columnVisibilityFeature,
  rowSelectionFeature,
  rowSortingFeature,
  columnMeta: {} as DataGridColumnLayout,
});

const helper = createColumnHelper<typeof companyTableFeatures, CompanyResult>();

/**
 * Each sortable column's id is its wire sort token, the same string `CompanySortField` allowlists,
 * so there is no click-to-field mapping that can drift. The columns below Notes carry no token, so
 * they are unsortable by construction and the server's ORDER BY allowlist stays the eight it was
 * written for.
 */
export const companyColumnsOf = lazily(() =>
  helper.columns([
  helper.accessor("companyName", {
    id: "name",
    header: strategyWording.text("companyColumns.company"),
    enableHiding: false,
    // The floor covers a twenty-odd-character name: the tick box, logo and gutters eat 80px before a
    // letter draws.
    meta: { share: 22, min: 256 },
    cell: (info) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <CompanyLogo name={info.getValue()} logo={info.row.original.logoUrl} size={28} />
        <TruncatedText
          value={info.getValue()}
          className="font-sans text-[13px] font-medium text-u-text"
        />
      </span>
    ),
  }),

  helper.display({
    id: "links",
    header: strategyWording.text("companyColumns.links"),
    enableSorting: false,
    meta: { share: 0, min: 112 },
    cell: (info) => {
      const company = info.row.original;
      return (
        <span className="flex justify-start gap-1">
          <CompanyLink url={company.website} icon={<Icon d={ICONS.globe} size={13} />} label={strategyWording.text("companyColumns.website")} companyName={company.companyName} reserve />
          <CompanyLink
            url={company.companyLinkedinUrl}
            icon={<NetworkMark network="linkedin" size={14} />}
            label="LinkedIn"
            companyName={company.companyName}
            reserve
          />
          <CompanyLink
            url={company.facebookUrl}
            icon={<NetworkMark network="facebook" size={14} />}
            label={strategyWording.text("companyColumns.facebook")}
            companyName={company.companyName}
            reserve
          />
          <CompanyLink url={company.twitterUrl} icon={<NetworkMark network="x" size={14} />} label="X" companyName={company.companyName} reserve />
        </span>
      );
    },
  }),

  helper.display({
    id: "fit",
    header: strategyWording.text("companyColumns.fit"),
    enableSorting: false,
    meta: { share: 0, min: 44 },
    // No score yet; it fills in when AI Research lands.
    cell: () => <span className="font-sans text-[13px] font-semibold text-u-text3">—</span>,
  }),

  helper.accessor("companyCountry", {
    id: "country",
    header: strategyWording.text("companyColumns.country"),
    meta: { share: 12, min: 82 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("industry", {
    id: "sector",
    header: strategyWording.text("companyColumns.sector"),
    meta: { share: 18, min: 100 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("companyCity", {
    id: "location",
    header: strategyWording.text("companyColumns.city"),
    meta: { share: 11, min: 82 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("annualRevenue", {
    id: "revenue",
    header: strategyWording.text("companyColumns.revenue"),
    meta: { share: 11, min: 82 },
    // 0 is Apollo's "unknown": the filter files it under Unknown and the sort sinks it, so the cell says so too.
    cell: (info) => <DataGridCell value={formatMoney(unknownWhenZero(info.getValue()))} />,
  }),

  helper.accessor("numEmployees", {
    id: "employees",
    header: strategyWording.text("companyColumns.employees"),
    meta: { share: 9, min: 74 },
    cell: (info) => <DataGridCell value={formatOptionalNumber(unknownWhenZero(info.getValue()))} />,
  }),

  helper.accessor("foundedYear", {
    id: "founded",
    header: strategyWording.text("companyColumns.founded"),
    meta: { share: 5, min: 84 },
    cell: (info) => <DataGridCell value={info.getValue()?.toString() ?? null} />,
  }),

  helper.accessor("shortDescription", {
    id: "notes",
    header: strategyWording.text("companyColumns.notes"),
    // Not in the server's sort allowlist: alphabetising a description answers no question.
    enableSorting: false,
    meta: { share: 12, min: 108 },
    cell: (info) => <DataGridCell value={info.getValue()} muted />,
  }),

  helper.accessor("companyPhone", {
    id: "phone",
    header: strategyWording.text("companyColumns.phone"),
    enableSorting: false,
    meta: { share: 10, min: 120 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("companyState", {
    id: "state",
    header: strategyWording.text("companyColumns.state"),
    enableSorting: false,
    meta: { share: 10, min: 96 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("companyAddress", {
    id: "address",
    header: strategyWording.text("companyColumns.address"),
    enableSorting: false,
    meta: { share: 16, min: 160 },
    cell: (info) => <DataGridCell value={info.getValue()} muted />,
  }),

  helper.accessor("parentCompany", {
    id: "parent",
    header: strategyWording.text("companyColumns.parentCompany"),
    enableSorting: false,
    meta: { share: 12, min: 108 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("totalFunding", {
    id: "totalFunding",
    header: strategyWording.text("companyColumns.totalFunding"),
    enableSorting: false,
    meta: { share: 10, min: 110 },
    cell: (info) => <DataGridCell value={formatMoney(info.getValue())} />,
  }),

  helper.accessor("latestFunding", {
    id: "latestFunding",
    header: strategyWording.text("companyColumns.latestFunding"),
    enableSorting: false,
    meta: { share: 11, min: 120 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("latestFundingAmount", {
    id: "latestFundingAmount",
    header: strategyWording.text("companyColumns.latestRound"),
    enableSorting: false,
    meta: { share: 10, min: 110 },
    cell: (info) => <DataGridCell value={formatMoney(info.getValue())} />,
  }),

  helper.accessor("lastRaisedAt", {
    id: "lastRaised",
    header: strategyWording.text("companyColumns.lastRaised"),
    enableSorting: false,
    meta: { share: 9, min: 104 },
    cell: (info) => <DataGridCell value={info.getValue()} />,
  }),

  helper.accessor("numberOfRetailLocations", {
    id: "retailLocations",
    header: strategyWording.text("companyColumns.retailLocations"),
    enableSorting: false,
    meta: { share: 9, min: 120 },
    cell: (info) => <DataGridCell value={formatOptionalNumber(info.getValue())} />,
  }),

  helper.accessor("keywords", {
    id: "keywords",
    header: strategyWording.text("companyColumns.keywords"),
    enableSorting: false,
    meta: { share: 18, min: 160 },
    cell: (info) => <DataGridCell value={joined(info.getValue())} muted />,
  }),

  helper.accessor("technologies", {
    id: "technologies",
    header: strategyWording.text("companyColumns.technologies"),
    enableSorting: false,
    meta: { share: 18, min: 160 },
    cell: (info) => <DataGridCell value={joined(info.getValue())} muted />,
  }),

  helper.accessor("sicCodes", {
    id: "sicCodes",
    header: strategyWording.text("companyColumns.sicCodes"),
    enableSorting: false,
    meta: { share: 10, min: 110 },
    cell: (info) => <DataGridCell value={joined(info.getValue())} />,
  }),

  helper.accessor("naicsCodes", {
    id: "naicsCodes",
    header: strategyWording.text("companyColumns.naicsCodes"),
    enableSorting: false,
    meta: { share: 10, min: 120 },
    cell: (info) => <DataGridCell value={joined(info.getValue())} />,
  }),
  ]),
);

/**
 * The sortable columns, in the order the table lays them out. Each token is a column id above and the
 * server's sort token — one string, so there is no click-to-field mapping that can drift — and this
 * list is what `useGridSort` checks a remembered preference against.
 */
export const COMPANY_SORT_FIELDS = [
  "name",
  "sector",
  "country",
  "location",
  "employees",
  "revenue",
  "founded",
] as const satisfies readonly CompanySortField[];

/** Everything below Notes starts hidden: a table that opened with all 24 would be a spreadsheet. */
export const DEFAULT_COLUMN_VISIBILITY: ColumnVisibilityState = {
  location: false,
  founded: false,
  phone: false,
  state: false,
  address: false,
  parent: false,
  totalFunding: false,
  latestFunding: false,
  latestFundingAmount: false,
  lastRaised: false,
  retailLocations: false,
  keywords: false,
  technologies: false,
  sicCodes: false,
  naicsCodes: false,
};

/**
 * A scrolled row without its name is a line of anonymous figures, so the name travels with it. v9
 * names the pinned regions logically, so `start` follows the reading direction rather than the CSS.
 */
export const COLUMN_PINNING: ColumnPinningState = {
  start: ["name"],
  end: [],
};

function unknownWhenZero(figure: number | null): number | null {
  return figure === 0 ? null : figure;
}
