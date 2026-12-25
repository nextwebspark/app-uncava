import { expect, it } from "vitest";
import { websiteDomain } from "./websiteDomain";

it.each([
  ["https://www.Harbour.example/about?x=1", "harbour.example"],
  ["harbour.example", "harbour.example"],
  ["", null],
  [null, null],
  ["not a site", null],
])("reads %s as %s", (website, domain) => {
  expect(websiteDomain(website)).toBe(domain);
});
