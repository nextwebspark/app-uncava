import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SelectionActionBar } from "./SelectionActionBar";

describe("SelectionActionBar", () => {
  it("shows how many are ticked, and names them for a screen reader", () => {
    render(
      <SelectionActionBar count={3} noun="company" plural="companies" onClear={vi.fn()}>
        <button type="button">Decline</button>
      </SelectionActionBar>,
    );
    const region = screen.getByRole("region", { name: "3 companies selected" });
    expect(region).toHaveTextContent(/^3 selected/);
  });
});
