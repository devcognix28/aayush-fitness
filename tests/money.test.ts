import { describe, expect, it } from "vitest";
import { rupeesToPaise, paiseToRupees, formatINR } from "@/lib/money";

describe("money helpers", () => {
  it("rupees ↔ paise", () => {
    expect(rupeesToPaise(1500)).toBe(150000);
    expect(rupeesToPaise(19.99)).toBe(1999);
    expect(rupeesToPaise(0.1 + 0.2)).toBe(30);
    expect(paiseToRupees(150050)).toBe(1500.5);
  });

  it("formats INR with Indian grouping", () => {
    const s = formatINR(12_345_600);
    expect(s).toContain("₹");
    expect(s).toContain("1,23,456");
    expect(formatINR(null)).toContain("0");
    expect(formatINR(150050)).toContain("1,500.5");
  });
});
