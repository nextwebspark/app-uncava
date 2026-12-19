#!/usr/bin/env node
// Compares two AssistantEval run records (ops/eval/assistant/run.sh writes them) and says whether the candidate is
// better, worse or the same as the baseline, with every answer side by side.
//
//   node ops/eval/assistant/compare.mjs <baseline.json> <candidate.json>   writes docs/eval/assistant-runs/compare-*.md
//   node ops/eval/assistant/compare.mjs --ledger <run.json>…              adds each run to the ledger in
//                                                                          docs/eval/assistant-eval.md
//
// A check on a turn is "pass" only when it passed on every repeat, "flaky" when it passed on some, "fail" when on
// none. A move between those is what the verdict counts; a single run cannot tell a change from noise.
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const runsDir = join(root, "docs", "eval", "assistant-runs");
const evalDoc = join(root, "docs", "eval", "assistant-eval.md");
const LEDGER_END = "<!-- ledger:end -->";
const RANK = { fail: 0, flaky: 1, pass: 2 };

const args = process.argv.slice(2);
if (args[0] === "--ledger" && args.length > 1) {
  for (const file of args.slice(1)) addToLedger(file);
} else if (args.length === 2) {
  compare(args[0], args[1]);
} else {
  console.error("usage: compare.mjs <baseline.json> <candidate.json> | compare.mjs --ledger <run.json>…");
  process.exit(2);
}

function load(file) {
  const run = JSON.parse(readFileSync(file, "utf8"));
  run.file = file;
  run.byTurn = new Map();
  for (const turn of run.turns) {
    const key = `${turn.conversation}#${turn.turn}`;
    if (!run.byTurn.has(key)) run.byTurn.set(key, []);
    run.byTurn.get(key).push(turn);
  }
  return run;
}

function stability(verdicts) {
  const judged = verdicts.filter((verdict) => verdict === "pass" || verdict === "fail");
  if (judged.length === 0) return "n/a";
  const passed = judged.filter((verdict) => verdict === "pass").length;
  return passed === judged.length ? "pass" : passed === 0 ? "fail" : "flaky";
}

function checkStates(run) {
  const states = new Map();
  for (const [key, repeats] of run.byTurn) {
    const names = new Set(repeats.flatMap((turn) => Object.keys(turn.checks ?? {})));
    for (const name of names) {
      states.set(`${key}|${name}`, stability(repeats.map((turn) => turn.checks?.[name] ?? "n/a")));
    }
  }
  return states;
}

function scoreboard(run) {
  const board = new Map();
  for (const [id, state] of checkStates(run)) {
    const name = id.split("|")[1];
    const row = board.get(name) ?? { pass: 0, flaky: 0, fail: 0, answersPassed: 0, answersJudged: 0 };
    if (state !== "n/a") row[state]++;
    board.set(name, row);
  }
  for (const turn of run.turns) {
    for (const [name, verdict] of Object.entries(turn.checks ?? {})) {
      const row = board.get(name);
      if (verdict === "pass" || verdict === "fail") row.answersJudged++;
      if (verdict === "pass") row.answersPassed++;
    }
  }
  return board;
}

function numberOf(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function percentile(values, share) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.ceil(share * sorted.length) - 1)];
}

function mean(values) {
  return values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function answered(run) {
  return run.turns.filter((turn) => !turn.failure);
}

function measure(turn, name) {
  if (name === "rounds") return numberOf(turn.measures?.rounds) ?? numberOf(turn.audit?.rounds);
  return numberOf(turn.measures?.[name]);
}

function metrics(run) {
  const done = answered(run);
  const first = done.filter((turn) => turn.turn === 0).map((turn) => turn.ms);
  const followUp = done.filter((turn) => turn.turn > 0).map((turn) => turn.ms);
  const repeats = [...new Set(run.turns.map((turn) => turn.repeat))];
  const firstMedianByRepeat = repeats
    .map((repeat) => percentile(done.filter((turn) => turn.repeat === repeat && turn.turn === 0).map((turn) => turn.ms), 0.5))
    .filter((value) => value !== null);
  const values = (name) => done.map((turn) => measure(turn, name)).filter((value) => value !== null);
  const cards = done.map((turn) => (turn.card ?? []).length).filter((size) => size > 0);
  return {
    turns: run.turns.length,
    failed: run.turns.length - done.length,
    firstP50: percentile(first, 0.5),
    firstP95: percentile(first, 0.95),
    followUpP50: percentile(followUp, 0.5),
    followUpP95: percentile(followUp, 0.95),
    firstMedianByRepeat,
    rounds: mean(values("rounds")),
    inputTokens: mean(values("inputTokens")),
    outputTokens: mean(values("outputTokens")),
    contextTokens: mean(values("contextTokens")),
    peakContextTokens: mean(values("peakContextTokens")),
    cachedTokens: mean(values("cachedTokens")),
    suggested: mean(cards),
    listStability: listStability(run),
  };
}

function jaccard(left, right) {
  const union = new Set([...left, ...right]);
  if (union.size === 0) return null;
  return [...left].filter((id) => right.has(id)).length / union.size;
}

function listStability(run) {
  const scores = [];
  for (const repeats of run.byTurn.values()) {
    const cards = repeats.filter((turn) => !turn.failure && (turn.card ?? []).length > 0)
      .map((turn) => new Set(turn.card.map((company) => company.id ?? company.name)));
    for (let left = 0; left < cards.length; left++) {
      for (let right = left + 1; right < cards.length; right++) scores.push(jaccard(cards[left], cards[right]));
    }
  }
  return mean(scores.filter((score) => score !== null));
}

function format(value, digits = 0) {
  if (value === null || value === undefined) return "—";
  return Number(value).toLocaleString("en-GB", { maximumFractionDigits: digits, minimumFractionDigits: digits });
}

function change(before, after) {
  if (before === null || after === null || before === 0) return "";
  const percent = ((after - before) / before) * 100;
  return ` (${percent >= 0 ? "+" : ""}${percent.toFixed(0)}%)`;
}

function rangesApart(left, right) {
  if (left.length === 0 || right.length === 0) return false;
  return Math.max(...left) < Math.min(...right) || Math.max(...right) < Math.min(...left);
}

function describe(run) {
  const meta = run.meta;
  return `**${meta.label}** — \`${meta.ref || "?"}\` @ \`${(meta.sha || "").slice(0, 9)}\`, ${meta.repeats} repeat(s), `
    + `model ${(meta.models ?? []).join(", ") || "?"}, ${meta.startedAt}`;
}

function compare(baselineFile, candidateFile) {
  const baseline = load(baselineFile);
  const candidate = load(candidateFile);
  const baseLabel = baseline.meta.label;
  const candLabel = candidate.meta.label;
  const out = [];
  const warnings = [];
  if (baseline.meta.casesSha256 !== candidate.meta.casesSha256) warnings.push("the cases differ");
  if (baseline.meta.harnessSha256 !== candidate.meta.harnessSha256) warnings.push("the harness differs");
  if ((baseline.meta.only || "") !== (candidate.meta.only || "")) warnings.push("the runs asked different conversations");

  const baseStates = checkStates(baseline);
  const candStates = checkStates(candidate);
  const improved = [];
  const regressed = [];
  for (const [id, before] of baseStates) {
    const after = candStates.get(id);
    if (after === undefined || before === "n/a" || after === "n/a") continue;
    if (RANK[after] > RANK[before]) improved.push({ id, before, after });
    if (RANK[after] < RANK[before]) regressed.push({ id, before, after });
  }
  const verdict = regressed.length === 0 && improved.length === 0 ? "Same"
    : regressed.length === 0 ? "Better"
    : improved.length === 0 ? "Worse" : "Mixed";

  const stamp = new Date().toISOString().slice(0, 16).replace(":", "");
  out.push(`# Assistant eval: ${baseLabel} vs ${candLabel}`, "");
  out.push(`- Baseline: ${describe(baseline)} (\`${basename(baselineFile)}\`)`);
  out.push(`- Candidate: ${describe(candidate)} (\`${basename(candidateFile)}\`)`);
  out.push("");
  if (warnings.length > 0) {
    out.push(`> **Not comparable as is: ${warnings.join(", ")}.** Re-run both on the same harness and cases.`, "");
  }
  out.push(`## Verdict: ${verdict}`, "");
  out.push(`${improved.length} check(s) improved, ${regressed.length} regressed, counting a check on a turn as pass `
    + "(every repeat), flaky (some) or fail (none).", "");
  const moves = [...regressed.map((move) => ({ ...move, sign: "▼" })), ...improved.map((move) => ({ ...move, sign: "▲" }))];
  if (moves.length > 0) {
    out.push("| | Turn | Question | Check | Baseline | Candidate |", "|---|---|---|---|---|---|");
    for (const move of moves) {
      const [key, check] = move.id.split("|");
      const question = (baseline.byTurn.get(key) ?? candidate.byTurn.get(key))[0].question;
      out.push(`| ${move.sign} | ${key} | ${question} | ${check} | ${move.before} | ${move.after} |`);
    }
    out.push("");
  }

  out.push("## Checks", "", `| Check | ${baseLabel}: pass · flaky · fail | ${candLabel}: pass · flaky · fail | `
    + `${baseLabel}: answers passed | ${candLabel}: answers passed |`, "|---|---|---|---|---|");
  const baseBoard = scoreboard(baseline);
  const candBoard = scoreboard(candidate);
  for (const name of new Set([...baseBoard.keys(), ...candBoard.keys()])) {
    const cell = (row) => (row ? `${row.pass} · ${row.flaky} · ${row.fail}` : "—");
    const share = (row) => (row && row.answersJudged > 0
      ? `${row.answersPassed}/${row.answersJudged} (${Math.round((100 * row.answersPassed) / row.answersJudged)}%)` : "—");
    out.push(`| ${name} | ${cell(baseBoard.get(name))} | ${cell(candBoard.get(name))} | ${share(baseBoard.get(name))} | `
      + `${share(candBoard.get(name))} |`);
  }
  out.push("");

  const before = metrics(baseline);
  const after = metrics(candidate);
  const latencyMoved = rangesApart(before.firstMedianByRepeat, after.firstMedianByRepeat)
    && Math.abs((after.firstP50 - before.firstP50) / before.firstP50) > 0.2;
  out.push("## Speed, size and stability", "", `| Measure | ${baseLabel} | ${candLabel} |`, "|---|---|---|");
  const row = (label, name, digits = 0) =>
    out.push(`| ${label} | ${format(before[name], digits)} | ${format(after[name], digits)}${change(before[name], after[name])} |`);
  row("Turns asked", "turns");
  row("Turns failed (error or no answer)", "failed");
  row("First turn p50 ms", "firstP50");
  row("First turn p95 ms", "firstP95");
  row("Follow-up p50 ms", "followUpP50");
  row("Follow-up p95 ms", "followUpP95");
  row("Model rounds per answer", "rounds", 1);
  row("Input tokens per answer", "inputTokens");
  row("Output tokens per answer", "outputTokens");
  row("First-round context tokens", "contextTokens");
  row("Largest-round context tokens", "peakContextTokens");
  row("Cached prompt tokens", "cachedTokens");
  row("Companies on a card (when one)", "suggested", 1);
  row("Same card across repeats (Jaccard)", "listStability", 2);
  out.push("");
  out.push(latencyMoved
    ? "First-turn latency moved by more than 20% and outside the spread of the repeats: likely real.\n"
    : "First-turn latency did not move beyond the repeats' own spread and 20%.\n");

  out.push("## Every turn", "");
  const keys = [...new Set([...baseline.byTurn.keys(), ...candidate.byTurn.keys()])];
  for (const key of keys) {
    const baseTurns = baseline.byTurn.get(key) ?? [];
    const candTurns = candidate.byTurn.get(key) ?? [];
    const question = (baseTurns[0] ?? candTurns[0]).question;
    out.push(`### ${key} — ${question}`, "");
    const checks = new Set([...baseTurns, ...candTurns].flatMap((turn) => Object.keys(turn.checks ?? {})));
    out.push(`| Check | ${baseLabel} | ${candLabel} |`, "|---|---|---|");
    const marks = (turns, check) => turns.map((turn) => ({ pass: "✓", fail: "✗" })[turn.checks?.[check]] ?? "·").join("");
    for (const check of checks) out.push(`| ${check} | ${marks(baseTurns, check)} | ${marks(candTurns, check)} |`);
    out.push("");
    const named = (turns) => new Set(turns.flatMap((turn) => (turn.card ?? []).map((company) => company.name)));
    const baseNames = named(baseTurns);
    const candNames = named(candTurns);
    const onlyCandidate = [...candNames].filter((name) => !baseNames.has(name));
    const onlyBaseline = [...baseNames].filter((name) => !candNames.has(name));
    if (onlyCandidate.length > 0 || onlyBaseline.length > 0) {
      out.push(`Companies only from ${candLabel}: ${onlyCandidate.join(", ") || "none"}. `
        + `Only from ${baseLabel}: ${onlyBaseline.join(", ") || "none"}.`, "");
    }
    for (const [label, turns] of [[baseLabel, baseTurns], [candLabel, candTurns]]) {
      turns.forEach((turn, index) => {
        const body = answerBlock(turn);
        if (index === 0) {
          out.push(`**${label}**, repeat ${turn.repeat}:`, "", body, "");
        } else {
          out.push(`<details><summary>${label}, repeat ${turn.repeat}</summary>`, "", body, "", "</details>", "");
        }
      });
    }
  }

  const output = join(runsDir, `compare-${safe(baseLabel)}-vs-${safe(candLabel)}-${stamp}Z.md`);
  writeFileSync(output, out.join("\n") + "\n");
  console.log(`Verdict: ${verdict} — ${improved.length} improved, ${regressed.length} regressed${warnings.length ? ` (WARNING: ${warnings.join(", ")})` : ""}`);
  console.log(`Report: ${relative(process.cwd(), output)}`);
}

function answerBlock(turn) {
  if (turn.failure) return `> **Failed:** ${turn.failure}`;
  const lines = [];
  const facts = [`${format(turn.ms)} ms`, `playbooks: ${(turn.playbooks ?? []).join(", ") || "none"}`];
  const rounds = measure(turn, "rounds");
  if (rounds !== null) facts.push(`${rounds} round(s)`);
  const input = measure(turn, "inputTokens");
  if (input !== null) facts.push(`${format(input)} input tokens`);
  lines.push(`_${facts.join(" · ")}_`);
  if ((turn.steps ?? []).length > 0) lines.push(`_Steps: ${turn.steps.join("; ")}_`);
  lines.push("");
  lines.push((turn.answer || "(no text)").split("\n").map((line) => `> ${line}`).join("\n"));
  for (const asked of turn.questions ?? []) {
    lines.push("", `Asked: ${asked.question} — ${(asked.options ?? []).join(" / ")}`);
  }
  if ((turn.card ?? []).length > 0) {
    lines.push("", `Card (${turn.card.length}): ${turn.card.map((company) => company.name + (company.stage ? ` [${company.stage}]` : "")).join(", ")}`);
  }
  return lines.join("\n");
}

function safe(label) {
  return String(label).replace(/[^A-Za-z0-9._-]/g, "-");
}

function addToLedger(file) {
  const run = load(file);
  const board = scoreboard(run);
  let pass = 0;
  let judged = 0;
  for (const row of board.values()) {
    pass += row.pass;
    judged += row.pass + row.flaky + row.fail;
  }
  const facts = metrics(run);
  const meta = run.meta;
  const line = `| ${meta.startedAt.slice(0, 10)} | ${meta.label} | \`${meta.ref}\` | \`${(meta.sha || "").slice(0, 9)}\` | `
    + `${(meta.models ?? []).join(", ")} | ${meta.repeats}${meta.only ? ` (${meta.only})` : ""} | ${pass}/${judged} | `
    + `${facts.failed}/${facts.turns} | ${format(facts.firstP50)} / ${format(facts.followUpP50)} | `
    + `${format(facts.inputTokens)} | [${basename(file)}](assistant-runs/${basename(file)}) |`;
  const doc = readFileSync(evalDoc, "utf8");
  if (!doc.includes(LEDGER_END)) {
    console.error(`No ${LEDGER_END} marker in ${evalDoc}`);
    process.exit(1);
  }
  if (doc.includes(`(assistant-runs/${basename(file)})`)) {
    console.log(`Already in the ledger: ${basename(file)}`);
    return;
  }
  writeFileSync(evalDoc, doc.replace(LEDGER_END, `${line}\n${LEDGER_END}`));
  console.log(`Ledger: added ${basename(file)}`);
}
