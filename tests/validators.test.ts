import { describe, expect, it } from "vitest";
import {
  indianPhone, paymentCreateSchema, planCreateSchema, passwordSchema, resetPasswordSchema, changePasswordSchema,
  staffCreateSchema, testimonialCreateSchema, blogCreateSchema, workoutCreateSchema, settingsUpdateSchema,
  memberUpdateSchema, progressCreateSchema, nullableUrl, slugSchema,
} from "@/lib/validators";

const ID = "ckxxxxxxxxxxxxxxxx01";

describe("indianPhone", () => {
  it.each(["+91 98765 43210", "09876543210", "9876543210", "91-98765-43210"])("normalises %s", (v) => {
    expect(indianPhone.parse(v)).toBe("9876543210");
  });
  it.each(["12345", "5876543210", "abcdefghij"])("rejects %s", (v) => {
    expect(indianPhone.safeParse(v).success).toBe(false);
  });
});

describe("payments", () => {
  it("requires a reference for non-cash", () => {
    expect(paymentCreateSchema.safeParse({ memberId: ID, amountPaise: 100, method: "UPI" }).success).toBe(false);
    expect(paymentCreateSchema.safeParse({ memberId: ID, amountPaise: 100, method: "UPI", referenceNo: "X1" }).success).toBe(true);
    expect(paymentCreateSchema.safeParse({ memberCode: "afc1", amountPaise: 100, method: "CASH" }).success).toBe(true);
  });
  it("rejects zero, fractional amounts, RAZORPAY and missing member", () => {
    expect(paymentCreateSchema.safeParse({ memberId: ID, amountPaise: 0, method: "CASH" }).success).toBe(false);
    expect(paymentCreateSchema.safeParse({ memberId: ID, amountPaise: 10.5, method: "CASH" }).success).toBe(false);
    expect(paymentCreateSchema.safeParse({ memberId: ID, amountPaise: 100, method: "RAZORPAY", referenceNo: "x" }).success).toBe(false);
    expect(paymentCreateSchema.safeParse({ amountPaise: 100, method: "CASH" }).success).toBe(false);
  });
});

describe("plans / slugs", () => {
  it("validates slug format", () => {
    expect(planCreateSchema.safeParse({ name: "Monthly", slug: "monthly-1", pricePaise: 150000, durationDays: 30 }).success).toBe(true);
    expect(planCreateSchema.safeParse({ name: "Monthly", slug: "Monthly Plan", pricePaise: 150000, durationDays: 30 }).success).toBe(false);
    expect(slugSchema.parse("  Hello-World ")).toBe("hello-world");
    expect(slugSchema.safeParse("bad--slug").success).toBe(false);
  });
});

describe("passwords", () => {
  it("enforces length and letter+digit", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("allletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("letters123456").success).toBe(true);
  });
  it("reset requires matching confirmation", () => {
    const token = "t".repeat(32);
    expect(resetPasswordSchema.safeParse({ token, password: "letters123456", confirmPassword: "letters123457" }).success).toBe(false);
    expect(resetPasswordSchema.safeParse({ token, password: "letters123456", confirmPassword: "letters123456" }).success).toBe(true);
  });
  it("change requires a different new password", () => {
    expect(
      changePasswordSchema.safeParse({ currentPassword: "letters123456", newPassword: "letters123456", confirmPassword: "letters123456" }).success,
    ).toBe(false);
  });
  it("staff create rejects unknown roles", () => {
    const base = { fullName: "Asha K", email: "A@x.com", password: "letters123456" };
    expect(staffCreateSchema.safeParse({ ...base, role: "ROOT" }).success).toBe(false);
    const ok = staffCreateSchema.parse({ ...base, role: "TRAINER" });
    expect(ok.email).toBe("a@x.com");
  });
});

describe("CMS", () => {
  it("testimonial cannot be published without consent", () => {
    const t = { authorName: "Ravi", content: "Great gym, great trainers!" };
    expect(testimonialCreateSchema.safeParse({ ...t, isPublished: true }).success).toBe(false);
    expect(testimonialCreateSchema.safeParse({ ...t, isPublished: true, consentGiven: true }).success).toBe(true);
  });
  it("URLs: https or site-relative only", () => {
    expect(nullableUrl.safeParse("https://x.com/a.jpg").success).toBe(true);
    expect(nullableUrl.safeParse("/images/a.jpg").success).toBe(true);
    expect(nullableUrl.parse("")).toBeNull();
    expect(nullableUrl.safeParse("javascript:alert(1)").success).toBe(false);
    expect(nullableUrl.safeParse("//evil.com/x").success).toBe(false);
  });
  it("blog defaults to DRAFT and blank fields become null", () => {
    const b = blogCreateSchema.parse({ title: "Hello", content: "Body", excerpt: "", publishedAt: "" });
    expect(b.status).toBe("DRAFT");
    expect(b.excerpt).toBeNull();
    expect(b.publishedAt).toBeNull();
    expect(b.tags).toEqual([]);
  });
});

describe("workouts / progress / members", () => {
  const ex = [{ name: "Squat", sets: 3, reps: "8-10" }];
  it("workout needs exercises and ordered dates", () => {
    expect(workoutCreateSchema.safeParse({ memberId: ID, title: "Plan A", exercises: [] }).success).toBe(false);
    expect(
      workoutCreateSchema.safeParse({ memberId: ID, title: "Plan A", exercises: ex, startDate: "2026-02-01", endDate: "2026-01-01" }).success,
    ).toBe(false);
    expect(workoutCreateSchema.safeParse({ memberId: ID, title: "Plan A", exercises: ex }).success).toBe(true);
  });
  it("progress needs at least one value and no far-future date", () => {
    expect(progressCreateSchema.safeParse({}).success).toBe(false);
    expect(progressCreateSchema.safeParse({ weightKg: 72.5 }).success).toBe(true);
    expect(progressCreateSchema.safeParse({ weightKg: 72.5, recordedAt: "2999-01-01" }).success).toBe(false);
    expect(progressCreateSchema.safeParse({ weightKg: 5 }).success).toBe(false);
  });
  it("member PATCH: '' clears, undefined leaves unchanged", () => {
    const r = memberUpdateSchema.parse({ email: "", address: "" });
    expect(r.email).toBeNull();
    expect(r.address).toBeNull();
    expect(r.lastName).toBeUndefined();
  });
});

describe("settings", () => {
  it("rejects unknown keys and bad values; normalises WhatsApp", () => {
    expect(settingsUpdateSchema.safeParse({ hacker: "x" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ contactEmail: "nope" }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ instagramUrl: "javascript:alert(1)" }).success).toBe(false);
    expect(settingsUpdateSchema.parse({ whatsappNumber: "+91 99999-99999" }).whatsappNumber).toBe("919999999999");
    expect(settingsUpdateSchema.parse({ address: "" }).address).toBeNull();
  });
});
