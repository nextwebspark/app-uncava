import { Button, Field, Modal } from "../../../components/ui";
import type { RankingCriterion } from "../api/types";
import { changedCriteria, type Weighting } from "../lib/ranking";
import { splitLabel } from "../lib/rankingWording";
import { reportsWording } from "../wording";

const MAX_RATIONALE = 1000;

/** Asks why before the team's scenario is saved; a weighting back at the baseline clears it instead. */
export function SaveScenarioDialog({
  open,
  criteria,
  baseline,
  weighting,
  atBaseline,
  rationale,
  saving,
  onRationale,
  onCancel,
  onSave,
}: {
  open: boolean;
  criteria: readonly RankingCriterion[];
  baseline: Weighting;
  weighting: Weighting;
  atBaseline: boolean;
  rationale: string;
  saving: boolean;
  onRationale: (rationale: string) => void;
  onCancel: () => void;
  onSave: () => void;
}) {
  const changed = changedCriteria(criteria, weighting.weights);
  return (
    <Modal
      open={open}
      onClose={onCancel}
      onSubmit={onSave}
      title={atBaseline ? reportsWording.text("saveScenarioDialog.returnToTheAgreedBaseline") : reportsWording.text("common.saveScenario")}
      subtitle={reportsWording.text("saveScenarioDialog.sharedWithEveryoneOnThis")}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel} disabled={saving}>
            {reportsWording.text("saveScenarioDialog.cancel")}
          </Button>
          <Button type="submit" loading={saving}>
            {atBaseline ? reportsWording.text("saveScenarioDialog.clearScenario") : reportsWording.text("saveScenarioDialog.save")}
          </Button>
        </div>
      }
    >
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 rounded-lg bg-u-raised px-4 py-3 text-body">
        <dt className="text-u-text3">{reportsWording.text("saveScenarioDialog.technicalBehavioural")}</dt>
        <dd className="text-right">
          {reportsWording.rich(
            "saveScenarioDialog.splitAgainstBaseline",
            { split: splitLabel(weighting.share), baseline: splitLabel(baseline.share) },
            {
              value: (chunks) => <span className="font-u-num">{chunks}</span>,
              dim: (chunks) => <span className="text-u-text3">{chunks}</span>,
            },
          )}
        </dd>
        <dt className="text-u-text3">{reportsWording.text("common.competencyWeights")}</dt>
        <dd className="text-right">
          {changed.length === 0
            ? reportsWording.text("saveScenarioDialog.asTheBrief")
            : reportsWording.text("saveScenarioDialog.changedFromTheBrief", {
              changedCount: changed.length,
            })}
        </dd>
      </dl>

      {atBaseline ? (
        <p className="mt-4 text-body text-u-text2">
          {reportsWording.text("saveScenarioDialog.thisWeightingIsTheBriefs")}
        </p>
      ) : (
        <div className="mt-4">
          <Field label={reportsWording.text("saveScenarioDialog.rationaleOptional")}>
            <textarea
              value={rationale}
              maxLength={MAX_RATIONALE}
              rows={4}
              onChange={(event) => onRationale(event.target.value)}
              placeholder={reportsWording.text("saveScenarioDialog.whyTheTeamIsTrying")}
              className="w-full resize-y rounded-md border border-u-border bg-u-sunken px-3 py-2 text-body placeholder:text-u-text3 focus:border-u-accent focus:outline-none"
            />
          </Field>
          <div className="mt-1 text-right text-meta text-u-text3">
            {rationale.length}/{MAX_RATIONALE}
          </div>
        </div>
      )}
    </Modal>
  );
}
