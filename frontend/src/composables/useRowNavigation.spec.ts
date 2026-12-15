import { describe, it, expect, vi } from "vitest";
import { handleRowClick } from "./useRowNavigation";

describe("handleRowClick", () => {
  it("invokes callback when a plain table cell is clicked", () => {
    const cb = vi.fn<() => void>();
    const td = document.createElement("td");
    const event = { button: 0, target: td } as unknown as MouseEvent;

    handleRowClick(event, cb);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("ignores clicks originating inside buttons or links", () => {
    const cb = vi.fn<() => void>();
    const td = document.createElement("td");
    const btn = document.createElement("button");
    td.appendChild(btn);

    const event = { button: 0, target: btn } as unknown as MouseEvent;
    handleRowClick(event, cb);
    expect(cb).not.toHaveBeenCalled();
  });

  it("ignores modifier-key clicks", () => {
    const cb = vi.fn<() => void>();
    const td = document.createElement("td");
    const event = { button: 0, metaKey: true, target: td } as unknown as MouseEvent;

    handleRowClick(event, cb);
    expect(cb).not.toHaveBeenCalled();
  });
});
