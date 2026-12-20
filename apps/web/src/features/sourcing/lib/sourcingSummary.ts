import { sourcingWording } from "../wording";
const countOf = (count: number, one: string, many: string) => sourcingWording.text("sourcingSummary.countCount", { count, one, many });

export const companiesOf = (count: number) => countOf(count, "company", "companies");

export const peopleOf = (count: number) => countOf(count, "executive", "executives");
