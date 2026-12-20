import { CurrencySelect } from "../../../../components/ui/CurrencySelect";
import { SegmentedControl, type SegmentedOption } from "../../../../components/ui/SegmentedControl";
import type { BaseSalaryMode, BonusBasis, Compensation, IncentiveType } from "../../api/types";
import { bonusValueAfterBasisChange, formatAmount, packageTotal } from "../../lib/compensation";
import {
  BASE_SALARY_MODE_LABELS,
  BONUS_BASIS_LABELS,
  INCENTIVE_TYPE_LABELS,
  OFFERED_BONUS_BASES,
  OFFERED_INCENTIVE_TYPES,
} from "../../lib/labels";
import { BenefitsTable } from "../BenefitsTable";
import { BriefPanel, ChipGroup, Eyebrow, FieldBlock, FigureInput, UnderlineField, withRecorded, type ChipOption } from "../BriefFields";
import { PackageSummary } from "../PackageSummary";
import { briefWording } from "../../wording";

const PERIOD_OPTIONS: SegmentedOption<BaseSalaryMode>[] = (Object.keys(BASE_SALARY_MODE_LABELS) as BaseSalaryMode[]).map((value) => ({
  value,
  get label() {
    return BASE_SALARY_MODE_LABELS[value];
  },
}));

const BONUS_OPTIONS: ChipOption<BonusBasis>[] = OFFERED_BONUS_BASES.map((value) => ({
  value,
  get label() { return BONUS_BASIS_LABELS[value]; },
}));

/** "None" is the absence of an incentive, which the wire spells as null rather than a fourth kind. */
type IncentiveChoice = IncentiveType | "NONE";

const INCENTIVE_OPTIONS: ChipOption<IncentiveChoice>[] = [
  ...OFFERED_INCENTIVE_TYPES.map((value) => ({ value, get label() { return INCENTIVE_TYPE_LABELS[value]; } })),
  { value: "NONE", get label() { return briefWording.text("compensationStep.none"); } },
];

const BONUS_CAPTIONS: Record<BonusBasis, string> = {
  get PERCENT_OF_BASE() { return briefWording.text("compensationStep.ofBaseSalary"); },
  get FIXED_AMOUNT() { return briefWording.text("compensationStep.perYear"); },
  get PERCENT_OF_TOTAL_FIXED() { return briefWording.text("compensationStep.ofTotalFixed"); },
  get MONTHS_OF_BASE() { return briefWording.text("compensationStep.monthsOfBase"); },
};

/** Step three: what the seat pays, and what that adds up to over a year. */
export function CompensationStep({
  compensation,
  onChange,
}: {
  compensation: Compensation;
  onChange: (patch: Partial<Compensation>, immediate?: boolean) => void;
}) {
  const { currency } = compensation;
  const isFixed = compensation.bonusBasis === "FIXED_AMOUNT";
  const total = packageTotal(compensation);
  const incentiveChoice: IncentiveChoice = compensation.incentiveType ?? "NONE";

  const calculatedBonus =
    total.bonus.max <= 0
      ? "—"
      : isFixed
        ? formatAmount(currency, total.bonus.max)
        : `${formatAmount(currency, total.bonus.min)} – ${formatAmount(currency, total.bonus.max)}`;

  return (
    <div className="flex flex-col gap-5">
      <BriefPanel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Eyebrow>{briefWording.text("common.baseSalary")}</Eyebrow>
          <SegmentedControl
            variant="uncava"
            label={briefWording.text("compensationStep.baseSalaryPeriod")}
            options={PERIOD_OPTIONS}
            value={compensation.baseSalaryMode}
            onChange={(baseSalaryMode) => onChange({ baseSalaryMode }, true)}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <CurrencySelect
            variant="compact"
            codesOnly
            value={currency}
            onChange={(code) => onChange({ currency: code }, true)}
          />
          <FigureInput
            grouped
            value={compensation.salaryMin}
            aria-label={briefWording.text("compensationStep.minimumBaseSalary")}
            placeholder="90,000"
            onChange={(salaryMin) => onChange({ salaryMin })}
            className="w-[140px]"
          />
          <span className="text-u-text3">–</span>
          <FigureInput
            grouped
            value={compensation.salaryMax}
            aria-label={briefWording.text("compensationStep.maximumBaseSalary")}
            placeholder="120,000"
            onChange={(salaryMax) => onChange({ salaryMax })}
            className="w-[140px]"
          />
        </div>
      </BriefPanel>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BriefPanel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>{briefWording.text("common.annualBonusTarget")}</Eyebrow>
            <ChipGroup
              size="sm"
              label={briefWording.text("compensationStep.bonusBasis")}
              options={withRecorded(BONUS_OPTIONS, compensation.bonusBasis, (basis) => BONUS_BASIS_LABELS[basis])}
              value={compensation.bonusBasis}
              onChange={(bonusBasis) =>
                onChange(
                  {
                    bonusBasis,
                    bonusValue: bonusValueAfterBasisChange(
                      compensation.bonusValue,
                      compensation.bonusBasis,
                      bonusBasis,
                    ),
                  },
                  true,
                )
              }
              className="flex-nowrap"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            {isFixed && <span className="type-figure-input text-u-text2">{currency}</span>}
            <FigureInput
              grouped={isFixed}
              decimals={isFixed ? 0 : 2}
              max={isFixed ? undefined : compensation.bonusBasis === "MONTHS_OF_BASE" ? 24 : 100}
              value={compensation.bonusValue}
              aria-label={briefWording.text("compensationStep.bonusTarget")}
              placeholder={isFixed ? "150,000" : "30"}
              onChange={(bonusValue) => onChange({ bonusValue })}
              className={isFixed ? "w-full max-w-[240px]" : "w-[6ch]"}
            />
            {!isFixed && <span className="type-figure-input text-u-text2">%</span>}
          </div>
          <span className="mt-1 block text-note text-u-text3">
            {compensation.bonusBasis ? BONUS_CAPTIONS[compensation.bonusBasis] : briefWording.text("compensationStep.chooseWhatTheFigureIs")}
          </span>
          <div className="mt-4 border-t border-u-border pt-3 text-note text-u-text2">
            {briefWording.rich("compensationStep.calculatedBonus", { calculatedBonus }, {
              span: (chunks) => <span className="font-u-num">{chunks}</span>,
            })}
          </div>
        </BriefPanel>

        <BriefPanel>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>{briefWording.text("compensationStep.ltip")}</Eyebrow>
            <ChipGroup
              size="sm"
              label={briefWording.text("compensationStep.longTermIncentive")}
              options={withRecorded(INCENTIVE_OPTIONS, incentiveChoice, (choice) =>
                choice === "NONE" ? briefWording.text("compensationStep.none") : INCENTIVE_TYPE_LABELS[choice],
              )}
              value={incentiveChoice}
              onChange={(choice) => onChange({ incentiveType: choice === null || choice === "NONE" ? null : choice }, true)}
              className="flex-nowrap"
            />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="type-figure-input text-u-text2">{currency}</span>
            <FigureInput
              grouped
              value={compensation.incentiveAmount}
              aria-label={briefWording.text("compensationStep.incentiveAmount")}
              placeholder="600,000"
              onChange={(incentiveAmount) => onChange({ incentiveAmount })}
              className="w-full max-w-[240px]"
            />
          </div>
          <span className="mt-1 block text-note text-u-text3">{briefWording.text("compensationStep.totalValue")}</span>
          <div className="mt-4 border-t border-u-border pt-2">
            <UnderlineField
              value={compensation.incentiveVesting ?? ""}
              aria-label={briefWording.text("compensationStep.vestingSchedule")}
              placeholder={briefWording.text("compensationStep.vestingSchedulePlaceholder")}
              onChange={(event) => onChange({ incentiveVesting: event.target.value || null })}
              // Quiet inline caption under the LTIP figure, not a field of its own — kept borderless
              // and unboxed rather than inheriting UnderlineField's usual box.
              className="rounded-none border-0 bg-transparent px-0 py-2 text-u-text2"
            />
          </div>
        </BriefPanel>
      </div>

      <FieldBlock label={briefWording.text("compensationStep.benefitsAllowances")}>
        <BenefitsTable
          benefits={compensation.benefits}
          onChange={(benefits, immediate) => onChange({ benefits }, immediate)}
        />
      </FieldBlock>

      <PackageSummary compensation={compensation} />
    </div>
  );
}
