import { expect, it } from "vitest";
import { sortableFieldsOf } from "../../../../lib/useGridSort";
import { BEST_MATCH, WORDING_COLUMNS, WORDING_SORT_FIELDS } from "./wordingColumns";

it("names exactly the columns that sort, so a remembered sort is never thrown away", () => {
  expect([...WORDING_SORT_FIELDS, BEST_MATCH].sort()).toEqual(sortableFieldsOf(WORDING_COLUMNS).sort());
});
