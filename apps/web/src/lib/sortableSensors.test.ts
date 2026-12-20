import { describe, expect, it } from "vitest";
import { sortableAccessibility, sortableAttributes } from "./sortableSensors";

describe("sortable lists' screen-reader words", () => {
  it("say where a dragged item is, so each move is announced", () => {
    const { announcements, screenReaderInstructions } = sortableAccessibility();
    const over = { id: "b", data: { current: { sortable: { index: 1, items: ["a", "b", "c"] } } } };
    expect(announcements.onDragOver?.({ active: { id: "a" }, over } as never)).toBe("Moved to position 2 of 3.");
    expect(announcements.onDragOver?.({ active: { id: "a" }, over: null } as never)).toBe("The item is outside the list.");
    expect(screenReaderInstructions.draggable).toMatch(/^To pick up a draggable item/);
    expect(sortableAttributes()).toEqual({ roleDescription: "sortable" });
  });
});
