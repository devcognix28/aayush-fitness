import { describe, expect, it } from "vitest";
import { addDays, startOfDayIST, endOfDayIST, startOfMonthIST, subscriptionEndDate, daysBetween } from "@/lib/dates";
import { reminderTargetWindow } from "@/lib/jobs/renewal-reminders";

describe("IST date helpers", () => {
  it("startOfDayIST is 18:30 UTC of the previous day", () => {
    // 10 Dec 2026 12:00 IST = 06:30 UTC
    const d = new Date("2026-12-10T06:30:00Z");
    expect(startOfDayIST(d).toISOString()).toBe("2026-12-09T18:30:00.000Z");
    expect(endOfDayIST(d).toISOString()).toBe("2026-12-10T18:29:59.999Z");
  });

  it("handles instants just after IST midnight (still previous UTC day)", () => {
    const d = new Date("2026-12-09T19:00:00Z"); // 00:30 IST on 10 Dec
    expect(startOfDayIST(d).toISOString()).toBe("2026-12-09T18:30:00.000Z");
  });

  it("startOfMonthIST", () => {
    expect(startOfMonthIST(new Date("2026-12-10T06:30:00Z")).toISOString()).toBe("2026-11-30T18:30:00.000Z");
    // 31 Dec 20:00 UTC is already 1 Jan IST
    expect(startOfMonthIST(new Date("2026-12-31T20:00:00Z")).toISOString()).toBe("2026-12-31T18:30:00.000Z");
  });

  it("30-day plan starting 1 Jan ends 30 Jan 23:59:59.999 IST", () => {
    const start = new Date("2026-12-31T18:30:00Z"); // 1 Jan 2027 00:00 IST
    expect(subscriptionEndDate(start, 30).toISOString()).toBe("2027-01-30T18:29:59.999Z");
    expect(subscriptionEndDate(start, 1).toISOString()).toBe("2027-01-01T18:29:59.999Z");
  });

  it("addDays / daysBetween", () => {
    const a = new Date("2026-01-01T00:00:00Z");
    expect(addDays(a, 3).toISOString()).toBe("2026-01-04T00:00:00.000Z");
    expect(daysBetween(a, addDays(a, 3))).toBe(3);
    expect(daysBetween(a, new Date(a.getTime() + 1000))).toBe(1);
  });
});

describe("renewal reminder window", () => {
  it("targets the whole IST calendar day N days ahead", () => {
    const now = new Date("2026-12-10T03:30:00Z"); // 09:00 IST, cron time
    const w = reminderTargetWindow(now, 3);
    expect(w.targetDayIST).toBe("2026-12-13");
    expect(w.windowStart.toISOString()).toBe("2026-12-12T18:30:00.000Z");
    expect(w.windowEnd.toISOString()).toBe("2026-12-13T18:29:59.999Z");
  });

  it("a 30-day sub started today is caught by the 29-day-ahead window", () => {
    const now = new Date("2026-12-10T03:30:00Z");
    const end = subscriptionEndDate(now, 30);
    const w = reminderTargetWindow(now, 29);
    expect(end >= w.windowStart && end <= w.windowEnd).toBe(true);
  });
});
