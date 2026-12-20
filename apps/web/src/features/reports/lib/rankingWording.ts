import { joinNames } from "../../../lib/format";
import type { RankedCandidate, RankingCriterion } from "../api/types";
import {
  differentiators,
  focusCriterion,
  gapWithout,
  hasBothPanels,
  type LeaderFlip,
  type RankedRow,
  SENSITIVITY_FROM,
  SENSITIVITY_TO,
  type Standing,
  standingOf,
  type Weighting,
} from "./ranking";
import { reportsWording } from "../wording";

/**
 * Every sentence the Ranking chapter says about its numbers, built from them alone — no model is asked, so each
 * claim is one the arithmetic makes. Every figure reads whole, as the drawer's Assessment tab does (#1469), and a lead
 * is the difference of the two whole totals shown, so the sentence and the table never disagree.
 */

export const wholeNumber = (value: number) => String(Math.round(value));

/** How far `ahead` leads `behind`, in the whole points both are shown in. */
export const leadOf = (ahead: number, behind: number) => String(Math.round(ahead) - Math.round(behind));

export function signedPoints(value: number): string {
  const rounded = Math.round(value);
  return reportsWording.text("rankingWording.signedPoints", {
    sign: rounded > 0 ? "plus" : rounded < 0 ? "minus" : "none",
    points: Math.abs(rounded),
  });
}

export function rankShiftLabel(shift: number): string {
  if (shift > 0) return reportsWording.text("rankingWording.upShift", { shift });
  if (shift < 0) return reportsWording.text("rankingWording.downShift", { shift: -shift });
  return reportsWording.text("rankingWording.noChange");
}

export const firstName = (candidate: RankedCandidate) => candidate.fullName.split(/\s+/)[0] || candidate.fullName;
const sentences = (...parts: (string | null)[]) => parts.filter(Boolean).join(" ");

export const splitLabel = (share: number) => `${share}:${100 - share}`;

export interface Insight {
  title: string;
  lead: string | null;
  text: string;
}

export function insightOf(
  rows: readonly RankedRow[],
  criteria: readonly RankingCriterion[],
  baseline: Weighting,
  scenario: Weighting,
  atBaseline: boolean,
): Insight | null {
  const [leader, runner] = rows;
  if (!leader) return null;
  const title = reportsWording.text("rankingWording.firstNameLeadsUnderThesePriorities", { firstName: firstName(leader.candidate) });
  if (!runner) {
    return { title, lead: null, text: reportsWording.text("rankingWording.firstNameIsTheOnlyCandidate", { firstName: firstName(leader.candidate) }) };
  }
  const lead = reportsWording.text("rankingWording.leadOver", { lead: leadOf(leader.total, runner.total), runner: firstName(runner.candidate) });
  if (atBaseline) {
    return {
      title,
      lead,
      text: reportsWording.text("rankingWording.baselineScores", {
        split: splitLabel(baseline.share),
        leader: firstName(leader.candidate),
        leaderTotal: wholeNumber(leader.total),
        runner: firstName(runner.candidate),
        runnerTotal: wholeNumber(runner.total),
      }),
    };
  }
  const leaderPoints = standingOf(leader.candidate, criteria, scenario).points;
  const runnerPoints = standingOf(runner.candidate, criteria, scenario).points;
  const technicalLeads = scenario.share >= 50;
  const panel = technicalLeads ? "technical" : "behavioural";
  const leaderPanel = technicalLeads ? leaderPoints.technical : leaderPoints.behavioural;
  const runnerPanel = technicalLeads ? runnerPoints.technical : runnerPoints.behavioural;
  const share = technicalLeads ? scenario.share : 100 - scenario.share;
  const text = hasBothPanels(criteria)
    ? reportsWording.text("rankingWording.panelVerdict", {
      panel,
      share,
      verdict: leaderPanel >= runnerPanel ? "favours" : "overturns",
      leader: firstName(leader.candidate),
      points: Math.round(leaderPanel),
    })
    : reportsWording.text("rankingWording.scoresAgainst", {
      leader: firstName(leader.candidate),
      leaderTotal: wholeNumber(leader.total),
      runner: firstName(runner.candidate),
      runnerTotal: wholeNumber(runner.total),
    });
  return { title, lead, text: sentences(text, focusLine(leader.candidate, runner.candidate, criteria, scenario)) };
}

/** Names the scenario's furthest-moved competency, and whether giving it that weight helps `a`'s lead or costs it. */
function focusLine(
  a: RankedCandidate,
  b: RankedCandidate,
  criteria: readonly RankingCriterion[],
  scenario: Weighting,
): string | null {
  const focus = focusCriterion(criteria, scenario.weights);
  if (!focus) return null;
  const lead = standingOf(a, criteria, scenario).total - standingOf(b, criteria, scenario).total;
  const leadWithoutIt = gapWithout(focus, a, b, criteria, scenario);
  return reportsWording.text("rankingWording.focusLine", {
    direction: scenario.weights[focus.key] > focus.weight ? "greater" : "less",
    criterion: focus.name,
    panel: focus.panel,
    effect: leadWithoutIt > lead ? "narrows" : "extends",
    name: firstName(a),
  });
}

export interface OrderExplanation {
  title: string;
  baselineEyebrow: string;
  baselineText: string;
  scenarioEyebrow: string;
  scenarioText: string;
  text: string;
}

/** Why the selected pair sits as it does under the scenario, against where the baseline put them. */
export function whyOrderOf(
  pair: readonly [Standing, Standing],
  pairAtBaseline: readonly [Standing, Standing],
  criteria: readonly RankingCriterion[],
  baseline: Weighting,
  scenario: Weighting,
  atBaseline: boolean,
): OrderExplanation {
  const [a, b] = pair;
  const [baseA, baseB] = pairAtBaseline;
  const baselineLeader = baseA.total >= baseB.total ? baseA : baseB;
  const baselineTrailer = baselineLeader === baseA ? baseB : baseA;
  const changed = criteria.some((criterion) => scenario.weights[criterion.key] !== criterion.weight);
  const scenarioEyebrow = atBaseline
    ? reportsWording.text("rankingWording.agreedBaselineEyebrow", { split: splitLabel(baseline.share) })
    : changed
      ? reportsWording.text("rankingWording.splitLabelCompetencyWeightChanges", {
        splitLabel: splitLabel(scenario.share),
      })
      : splitLabel(scenario.share);
  const allocation = hasBothPanels(criteria)
    ? reportsWording.text("rankingWording.allocation", {
      share: scenario.share,
      verdict: a.points.technical >= b.points.technical ? "favours" : "limits",
      name: firstName(a.candidate),
      points: Math.round(a.points.technical),
    })
    : reportsWording.text("rankingWording.onlyOneGroupOfCompetencies");
  return {
    title: baselineLeader.candidate.candidateId === a.candidate.candidateId ? reportsWording.text("rankingWording.whyTheOrderHolds") : reportsWording.text("rankingWording.whyTheOrderChanges"),
    baselineEyebrow: reportsWording.text("rankingWording.agreedBaselineEyebrow", { split: splitLabel(baseline.share) }),
    baselineText: reportsWording.text("rankingWording.firstNameLeadsByLeadPts", {
      firstName: firstName(baselineLeader.candidate),
      lead: leadOf(baselineLeader.total, baselineTrailer.total),
    }),
    scenarioEyebrow,
    scenarioText: reportsWording.text("rankingWording.firstNameLeadsByLeadPts", {
      firstName: firstName(a.candidate),
      lead: leadOf(a.total, b.total),
    }),
    text: sentences(
      allocation,
      focusLine(a.candidate, b.candidate, criteria, scenario),
      reportsWording.text("rankingWording.assessedScoresUnchanged"),
    ),
  };
}

/** `leader` is whoever leads where the range starts, which the flips are counted from. */
export function sensitivityOf(flips: readonly LeaderFlip[] | null, leader: Standing | undefined): string | null {
  if (flips === null || !leader) return null;
  if (flips.length === 0) {
    return reportsWording.text("rankingWording.sensitivityNoFlip", {
      firstName: firstName(leader.candidate),
      sensitivityFrom: SENSITIVITY_FROM,
      sensitivityTo: SENSITIVITY_TO,
    });
  }
  const points = flips.map((flip, index) =>
    reportsWording.text("rankingWording.flipPoint", {
      at: Math.round(flip.at),
      first: index === 0 ? "yes" : "no",
      from: firstName(flip.from),
      to: firstName(flip.to),
    }),
  );
  return reportsWording.text("rankingWording.sensitivityFlips", {
    points: points.reduce((before, after) => reportsWording.text("rankingWording.pointThenPoint", { before, after })),
  });
}

export function differentiatorsOf(a: RankedCandidate, b: RankedCandidate, criteria: readonly RankingCriterion[]): string {
  const { forA, forB, notCompared } = differentiators(a, b, criteria);
  const side = (candidate: RankedCandidate, gaps: typeof forA) =>
    gaps.length === 0
      ? null
      : reportsWording.text("rankingWording.sideGaps", {
        name: firstName(candidate),
        gaps: joinNames(
          gaps.map((gap) => reportsWording.text("rankingWording.gapIn", { gap: wholeNumber(gap.gap), criterion: gap.criterion.name })),
        ),
      });
  const sides = [side(a, forA), side(b, forB)].filter(Boolean);
  const lines = sides.length > 0 ? sides.join(" ") : reportsWording.text("rankingWording.theyScoreAlikeOnEvery");
  return sentences(lines, notCompared > 0 ? reportsWording.text("rankingWording.notComparedCount", { notCompared }) : null);
}

export function validateOf(pair: readonly [RankedRow, RankedRow], baselineLeader: RankedCandidate): string {
  const unscored = pair[0].unscoredCount + pair[1].unscoredCount;
  return sentences(
    unscored > 0 ? reportsWording.text("rankingWording.scoreTheUnscored", { unscored }) : null,
    reportsWording.text("rankingWording.reviewTheEvidence", { name: firstName(baselineLeader) }),
  );
}

/** An AI draft nobody has confirmed is counted as unscored, and said so. */
export function unscoredLabel(unscored: number, unconfirmed: number): string {
  return unconfirmed > 0
    ? reportsWording.text("rankingWording.unscoredWithDrafts", { unscored, unconfirmed })
    : reportsWording.text("rankingWording.unscoredCount", { unscored });
}

export function evidenceContextOf(candidate: RankedCandidate, formatDate: (iso: string) => string): string {
  const { assessment } = candidate;
  const evidenced = assessment.scores.filter((score) => score.hasEvidence).length;
  const parts = [
    reportsWording.text("rankingWording.reviewState", {
      name: firstName(candidate),
      status: assessment.status === "reviewed" ? "reviewed" : "draft",
      by: assessment.reviewedByName ? "yes" : "no",
      reviewer: assessment.reviewedByName ?? "",
      on: assessment.reviewedAt ? "yes" : "no",
      date: assessment.reviewedAt ? formatDate(assessment.reviewedAt) : "",
    }),
    reportsWording.text("rankingWording.evidenceOn", { evidenced, count: assessment.criteriaCount }),
  ];
  const unscored = assessment.criteriaCount - assessment.scoredCount;
  if (unscored > 0) parts.push(unscoredLabel(unscored, assessment.unconfirmedCount));
  if (assessment.retiredCount > 0) {
    parts.push(reportsWording.text("rankingWording.retiredNotCounted", {
      retiredCount: assessment.retiredCount,
    }));
  }
  return `${parts.join(" · ")}.`;
}
