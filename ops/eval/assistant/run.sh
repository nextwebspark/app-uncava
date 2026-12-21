#!/usr/bin/env bash
# Runs AssistantEval against any git ref and files the run record in this checkout's docs/eval/assistant-runs.
#
#   ops/eval/assistant/run.sh <git-ref> <label> [repeats]
#
# The ref is checked out into a throwaway worktree and given this checkout's harness and cases, so a before and an
# after are asked the same questions and scored the same way. Needs Docker (Testcontainers) and Application Default
# Credentials for Vertex (gcloud auth application-default login). Never touches a running stack or a shared database.
#
#   ASSISTANT_EVAL_REPEATS   repeats when the third argument is left out (default 3)
#   ASSISTANT_EVAL_ONLY      comma list of conversation ids, for a quick smoke
#   GOOGLE_CLOUD_PROJECT     Vertex project (the harness defaults to hak-talent-mapping)
set -euo pipefail

if [[ $# -lt 2 ]]; then
  echo "usage: $0 <git-ref> <label> [repeats]" >&2
  exit 2
fi
ref=$1
label=$2
repeats=${3:-${ASSISTANT_EVAL_REPEATS:-3}}

ledger=$(cd "$(dirname "$0")/../../.." && pwd)
harness=apps/api/src/test/java/app/lightmove/api/eval/AssistantEval.java
cases=apps/api/src/main/resources/eval/assistant-cases.json
sha=$(git -C "$ledger" rev-parse --verify "$ref^{commit}")

scratch=$(mktemp -d "${TMPDIR:-/tmp}/assistant-eval-XXXXXX")
tree="$scratch/tree"
log="$scratch/maven.log"
cleanup() {
  git -C "$ledger" worktree remove --force "$tree" 2>/dev/null || true
  rm -rf "$scratch"
}
trap cleanup EXIT

git -C "$ledger" worktree add --detach --quiet "$tree" "$sha"
cp "$ledger/$harness" "$tree/$harness"
cp "$ledger/$cases" "$tree/$cases"

echo "Asking ${label} (${ref} @ ${sha:0:9}), ${repeats} repeat(s)…"
set +e
(
  cd "$tree/apps/api"
  ASSISTANT_EVAL_LABEL="$label" ASSISTANT_EVAL_REF="$ref" ASSISTANT_EVAL_SHA="$sha" \
  ASSISTANT_EVAL_REPEATS="$repeats" ASSISTANT_EVAL_OUT="$ledger/docs/eval/assistant-runs" \
    ./mvnw -B test -Dgroups=eval -DexcludedGroups= -Dtest=AssistantEval -Dsurefire.failIfNoSpecifiedTests=false
) >"$log" 2>&1
status=$?
set -e

if [[ $status -ne 0 ]]; then
  tail -n 80 "$log" >&2
  kept="$ledger/apps/api/target/assistant-eval-failed.log"
  mkdir -p "$(dirname "$kept")"
  cp "$log" "$kept"
  echo "AssistantEval failed (exit $status); full log at $kept" >&2
  exit $status
fi
grep -E "Assistant eval run written to|Checks passed:" "$log"
