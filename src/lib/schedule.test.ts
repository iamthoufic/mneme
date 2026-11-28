import { describe, expect, it } from "vitest";
import { mergeDone, pending, stages } from "./schedule";
import { monthGrid } from "./dates";

describe("month grid", () => {
  it("uses only the weeks a month needs", () => {
    // Nov 2026 starts on Sunday and has 30 days: 5 rows, ending Sat 5 Dec
    const g = monthGrid(2026, 10);
    expect(g).toHaveLength(35);
    expect(g[0]).toBe("2026-11-01");
    expect(g.at(-1)).toBe("2026-12-05");
    // Feb 2026 starts Sunday, 28 days: exactly 4 rows, no next-month days
    expect(monthGrid(2026, 1)).toHaveLength(28);
  });
});

describe("Revision-60 schedule", () => {
  it("matches the Otosclerosis example", () => {
    const s = stages({ studiedOn: "2026-11-22", done: {} }, "2026-11-22");
    expect(s.map((x) => x.due)).toEqual([
      "2026-11-22", "2026-11-23", "2026-11-25", "2026-11-29", "2026-12-06", "2026-12-22", "2027-01-21",
    ]);
  });

  it("keeps a missed revision overdue and never moves later dates", () => {
    const t = { studiedOn: "2026-11-22", done: { 0: "2026-11-22", 1: "2026-11-23" } };
    const p = pending(t, "2026-11-27");
    expect(p).toHaveLength(1);
    expect(p[0]).toMatchObject({ label: "Day 3", status: "overdue", late: 2, due: "2026-11-25" });
    // D7 stays on its original date
    expect(stages(t, "2026-11-27")[3].due).toBe("2026-11-29");
  });

  it("stays overdue weeks later until ticked", () => {
    const t = { studiedOn: "2026-11-22", done: {} };
    expect(pending(t, "2027-03-01").map((s) => s.label)).toEqual(["Day 0", "Day 1", "Day 3", "Day 7", "Day 14", "Day 30", "Day 60"]);
  });

  it("handles month and leap-year boundaries", () => {
    const s = stages({ studiedOn: "2028-02-28", done: {} }, "2028-02-28");
    expect(s[1].due).toBe("2028-02-29");
    expect(s[2].due).toBe("2028-03-02");
  });

  it("merges done maps from two devices", () => {
    expect(mergeDone({ 0: "2026-11-22", 2: "2026-11-26" }, { 1: "2026-11-23", 2: "2026-11-25" })).toEqual({
      0: "2026-11-22", 1: "2026-11-23", 2: "2026-11-25",
    });
  });
});
