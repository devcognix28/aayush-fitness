import { z } from "zod";
// Relative imports (no "@/" alias) keep this file usable from scripts and unit tests.
import { GALLERY_CATEGORIES, SETTING_KEYS } from "./constants";
import { ROLES } from "./permissions";

// ───────────── primitives ─────────────

/** Accepts "+91 98765 43210", "09876543210", "9876543210" → "9876543210". */
export const indianPhone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s\-()]/g, "").replace(/^(\+91|91|0)(?=\d{10}$)/, ""))
  .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a valid 10-digit Indian mobile number");

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email()
  .max(160)
  .optional()
  .or(z.literal("").transform(() => undefined));

const cuid = z.string().min(10).max(40);
const paise = z.number().int().min(0).max(10_000_000_00); // up to ₹1 crore
const isoDate = z.coerce.date();

export const SubscriptionStatusEnum = z.enum(["ACTIVE", "EXPIRED", "SUSPENDED", "CANCELLED"]);
export const PaymentMethodEnum = z.enum(["UPI", "CASH", "CARD", "NETBANKING", "RAZORPAY"]);
export const ManualPaymentMethodEnum = z.enum(["UPI", "CASH", "CARD", "NETBANKING"]);
export const LeadStatusEnum = z.enum(["NEW", "CONTACTED", "TRIAL_BOOKED", "VISITED", "CONVERTED", "NOT_INTERESTED"]);
export const LeadSourceEnum = z.enum([
  "WEBSITE", "WALK_IN", "PHONE", "WHATSAPP", "INSTAGRAM", "FACEBOOK", "GOOGLE", "REFERRAL", "OTHER",
]);
export const TrialStatusEnum = z.enum(["REQUESTED", "CONFIRMED", "ATTENDED", "NO_SHOW", "CANCELLED"]);
export const GenderEnum = z.enum(["MALE", "FEMALE", "OTHER", "UNDISCLOSED"]);

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

// ───────────── payments (shared) ─────────────

export const inlinePaymentSchema = z.object({
  method: ManualPaymentMethodEnum,
  /** Defaults to subscription net price if omitted */
  amountPaise: paise.optional(),
  referenceNo: optionalText(100),
  notes: optionalText(500),
});

export const paymentCreateSchema = z
  .object({
    memberId: cuid.optional(),
    memberCode: z.string().trim().toUpperCase().max(20).optional(),
    subscriptionId: cuid.optional(),
    amountPaise: paise.refine((v) => v > 0, "Amount must be greater than 0"),
    method: ManualPaymentMethodEnum, // RAZORPAY payments only come through the webhook
    referenceNo: optionalText(100),
    paidAt: isoDate.optional(),
    notes: optionalText(500),
  })
  .refine((d) => d.memberId || d.memberCode, { message: "memberId or memberCode is required", path: ["memberId"] })
  .refine((d) => d.method === "CASH" || !!d.referenceNo, {
    message: "Reference / transaction number is required for non-cash payments",
    path: ["referenceNo"],
  });

export const paymentListQuery = paginationQuery.extend({
  memberId: cuid.optional(),
  method: PaymentMethodEnum.optional(),
  status: z.enum(["PENDING", "SUCCESS", "FAILED", "REFUNDED"]).optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
});

// ───────────── members ─────────────

const memberBase = z.object({
  firstName: z.string().trim().min(1).max(60),
  lastName: optionalText(60),
  phone: indianPhone,
  email: optionalEmail,
  gender: GenderEnum.default("UNDISCLOSED"),
  dateOfBirth: isoDate.optional(),
  address: optionalText(300),
  emergencyContactName: optionalText(80),
  emergencyContactPhone: indianPhone.optional(),
  medicalNotes: optionalText(1000),
  fitnessGoal: optionalText(300),
  assignedTrainerId: cuid.optional().nullable(),
  joinDate: isoDate.optional(),
});

export const memberCreateSchema = memberBase.extend({
  /** Optional: start a plan immediately on registration */
  planId: cuid.optional(),
  discountPaise: paise.default(0),
  payment: inlinePaymentSchema.optional(),
  /** Link to the enquiry this member converted from */
  enquiryId: cuid.optional(),
});

/** Hoisted helper (also used by the CMS schemas below): "" → null clears, undefined leaves unchanged. */
function clearableText(max: number) {
  return z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v === undefined ? undefined : v ? v : null));
}

// PATCH: optional fields can be cleared by sending "" or null.
export const memberUpdateSchema = memberBase.partial().extend({
  lastName: clearableText(60),
  email: z
    .union([z.literal(""), z.null(), z.string().trim().toLowerCase().email().max(160)])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null)),
  dateOfBirth: z
    .union([z.literal(""), z.null(), isoDate])
    .optional()
    .transform((v) => (v === undefined ? undefined : v === "" || v === null ? null : v)),
  address: clearableText(300),
  emergencyContactName: clearableText(80),
  emergencyContactPhone: z
    .union([z.literal(""), z.null(), indianPhone])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null)),
  medicalNotes: clearableText(1000),
  fitnessGoal: clearableText(300),
  assignedTrainerId: z
    .union([z.literal(""), z.null(), cuid])
    .optional()
    .transform((v) => (v === undefined ? undefined : v ? v : null)),
});

export const memberListQuery = paginationQuery.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(["active", "expired", "suspended", "all"]).default("all"),
});

export const renewSchema = z.object({
  planId: cuid,
  /** Defaults to the day after the current subscription ends (or today if lapsed) */
  startDate: isoDate.optional(),
  discountPaise: paise.default(0),
  payment: inlinePaymentSchema.optional(),
});

export const suspendSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("suspend"), reason: z.string().trim().min(3).max(300) }),
  z.object({ action: z.literal("resume") }),
]);

// ───────────── plans ─────────────

export const planCreateSchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens"),
  description: optionalText(500),
  pricePaise: paise.refine((v) => v > 0, "Price must be greater than 0"),
  durationDays: z.number().int().min(1).max(1095),
  features: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  isPersonalTraining: z.boolean().default(false),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});
export const planUpdateSchema = planCreateSchema.partial();

// ───────────── subscriptions ─────────────

export const subscriptionCreateSchema = z.object({
  memberId: cuid,
  planId: cuid,
  startDate: isoDate.optional(),
  discountPaise: paise.default(0),
  payment: inlinePaymentSchema.optional(),
});

export const subscriptionListQuery = paginationQuery.extend({
  memberId: cuid.optional(),
  status: SubscriptionStatusEnum.optional(),
  expiringInDays: z.coerce.number().int().min(0).max(90).optional(),
});

// ───────────── attendance ─────────────

export const checkInSchema = z
  .object({
    memberId: cuid.optional(),
    /** Member code or phone typed at the front desk */
    lookup: z.string().trim().min(3).max(20).optional(),
    method: z.enum(["MANUAL", "QR", "BIOMETRIC"]).default("MANUAL"),
    /** Managers may override the "no active plan" block */
    force: z.boolean().default(false),
  })
  .refine((d) => d.memberId || d.lookup, { message: "memberId or lookup is required", path: ["lookup"] });

export const attendanceListQuery = paginationQuery.extend({
  date: isoDate.optional(),
  memberId: cuid.optional(),
});

// ───────────── public forms (spam-protected) ─────────────

const spamFields = {
  /** Honeypot: hidden input real users never fill. */
  website: z.string().max(200).optional(),
  /** Client timestamp (ms) when the form was rendered — bots submit instantly. */
  formStartedAt: z.number().int().optional(),
};

export const publicEnquirySchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: indianPhone,
  email: optionalEmail,
  message: optionalText(1000),
  interestedIn: optionalText(80),
  source: LeadSourceEnum.default("WEBSITE"),
  ...spamFields,
});

export const publicTrialSchema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: indianPhone,
  email: optionalEmail,
  preferredDate: isoDate.refine((d) => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const max = new Date(today.getTime() + 60 * 86_400_000);
    return d >= new Date(today.getTime() - 86_400_000) && d <= max;
  }, "Pick a date within the next 60 days"),
  preferredSlot: z.enum(["MORNING_6_9", "MIDDAY_9_12", "AFTERNOON_12_4", "EVENING_4_7", "NIGHT_7_10"]),
  message: optionalText(500),
  ...spamFields,
});

// ───────────── enquiries (admin) ─────────────

export const enquiryAdminCreateSchema = publicEnquirySchema.omit({ website: true, formStartedAt: true }).extend({
  assignedStaffId: cuid.optional(),
});

export const enquiryUpdateSchema = z
  .object({
    status: LeadStatusEnum.optional(),
    assignedStaffId: cuid.nullable().optional(),
    notes: optionalText(2000),
    convertedMemberId: cuid.optional(),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export const enquiryNoteSchema = z.object({
  body: z.string().trim().min(1).max(2000),
  followUpAt: isoDate.optional(),
});

export const enquiryListQuery = paginationQuery.extend({
  status: LeadStatusEnum.optional(),
  source: LeadSourceEnum.optional(),
  q: z.string().trim().max(100).optional(),
});

// ───────────── trials (admin) ─────────────

export const trialUpdateSchema = z
  .object({
    status: TrialStatusEnum.optional(),
    trainerId: cuid.nullable().optional(),
    preferredDate: isoDate.optional(),
    preferredSlot: z.string().trim().max(40).optional(),
    notes: optionalText(1000),
  })
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export const trialListQuery = paginationQuery.extend({
  status: TrialStatusEnum.optional(),
  from: isoDate.optional(),
});

// ═════════════════════ Phase 2.1: staff, CMS, training, settings, auth ═════════════════════


export const RoleEnum = z.enum(ROLES);
export const ContentStatusEnum = z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const GalleryCategoryEnum = z.enum(GALLERY_CATEGORIES);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(2)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers and hyphens");

/**
 * Text that can be cleared: "" → null (clear), undefined → undefined (leave unchanged on PATCH).
 * Admin forms always send every field, so a blank input clears the column.
 */
export const nullableText = (max: number) => clearableText(max);

/** http(s) URL or site-relative path ("/images/x.jpg"); "" → null. */
export const nullableUrl = nullableText(500).refine(
  (v) => v == null || /^https?:\/\/[^\s]+$/i.test(v) || /^\/[^\s/][^\s]*$/.test(v),
  "Enter a full https:// URL or a site path starting with /",
);

const requiredUrl = z
  .string()
  .trim()
  .min(1, "Required")
  .max(500)
  .refine((v) => /^https?:\/\/[^\s]+$/i.test(v) || /^\/[^\s/][^\s]*$/.test(v), "Enter a full https:// URL or a site path starting with /");

const stringList = (maxItems: number, maxLen: number) =>
  z.array(z.string().trim().min(1).max(maxLen)).max(maxItems).default([]);

const nullableInt = (min: number, max: number) => z.number().int().min(min).max(max).nullish();
const nullableNumber = (min: number, max: number) => z.number().min(min).max(max).nullish();
const nullableDate = z
  .union([z.literal(""), z.null(), z.coerce.date()])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "" || v === null ? null : v));

const sortOrder = z.number().int().min(0).max(10_000).default(0);

const nonEmpty = (d: Record<string, unknown>) => Object.values(d).some((v) => v !== undefined);

// ───────────── passwords ─────────────

export const passwordSchema = z
  .string()
  .min(12, "Use at least 12 characters")
  .max(128)
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Include at least one letter and one number");

export const forgotPasswordSchema = z.object({ email: z.string().trim().toLowerCase().email().max(160) });

export const resetPasswordSchema = z
  .object({ token: z.string().trim().min(20).max(200), password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] });

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1).max(200), newPassword: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.newPassword === d.confirmPassword, { message: "Passwords do not match", path: ["confirmPassword"] })
  .refine((d) => d.newPassword !== d.currentPassword, { message: "New password must be different", path: ["newPassword"] });

// ───────────── staff (SUPER_ADMIN) ─────────────

export const staffCreateSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  email: z.string().trim().toLowerCase().email().max(160),
  phone: indianPhone.optional().or(z.literal("").transform(() => undefined)),
  role: RoleEnum,
  designation: optionalText(80),
  joinedAt: isoDate.optional(),
  password: passwordSchema,
});

export const staffUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(80).optional(),
    phone: indianPhone.nullable().optional().or(z.literal("").transform(() => null)),
    role: RoleEnum.optional(),
    designation: nullableText(80),
    isActive: z.boolean().optional(),
  })
  .refine(nonEmpty, "Nothing to update");

// ───────────── trainers ─────────────

const trainerBase = z.object({
  fullName: z.string().trim().min(2).max(80),
  slug: slugSchema.optional().or(z.literal("").transform(() => undefined)),
  photoUrl: nullableUrl,
  designation: nullableText(80),
  qualifications: stringList(15, 120),
  certifications: stringList(15, 120),
  specializations: stringList(15, 80),
  languages: stringList(10, 40),
  experienceYears: z.number().int().min(0).max(60).default(0),
  bio: nullableText(2000),
  philosophy: nullableText(2000),
  isVerified: z.boolean().default(false),
  isPublished: z.boolean().default(false),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  /** Link to a Staff login (role TRAINER) so the trainer sees their own members */
  staffId: cuid.nullish().or(z.literal("").transform(() => null)),
});
export const trainerCreateSchema = trainerBase;
export const trainerUpdateSchema = trainerBase.partial().refine(nonEmpty, "Nothing to update");

// ───────────── programmes ─────────────

const programmeBase = z.object({
  title: z.string().trim().min(2).max(100),
  slug: slugSchema.optional().or(z.literal("").transform(() => undefined)),
  summary: nullableText(300),
  description: nullableText(5000),
  imageUrl: nullableUrl,
  level: nullableText(40),
  durationWeeks: nullableInt(1, 104),
  isPublished: z.boolean().default(false),
  sortOrder,
});
export const programmeCreateSchema = programmeBase;
export const programmeUpdateSchema = programmeBase.partial().refine(nonEmpty, "Nothing to update");

// ───────────── gallery ─────────────

const galleryBase = z.object({
  title: nullableText(120),
  imageUrl: requiredUrl,
  altText: z.string().trim().min(3, "Describe the image for screen readers").max(200),
  category: GalleryCategoryEnum,
  isPublished: z.boolean().default(true),
  sortOrder,
});
export const galleryCreateSchema = galleryBase;
export const galleryUpdateSchema = galleryBase.partial().refine(nonEmpty, "Nothing to update");

// ───────────── testimonials ─────────────

const testimonialBase = z.object({
  authorName: z.string().trim().min(2).max(80),
  content: z.string().trim().min(10).max(2000),
  rating: nullableInt(1, 5),
  photoUrl: nullableUrl,
  memberId: cuid.nullish().or(z.literal("").transform(() => null)),
  consentGiven: z.boolean().default(false),
  /** e.g. "Signed consent form", "WhatsApp message 12 Dec" */
  consentSource: nullableText(200),
  isPublished: z.boolean().default(false),
  sortOrder,
});
export const CONSENT_REQUIRED_MESSAGE = "Record the member's consent before publishing this testimonial";
export const testimonialCreateSchema = testimonialBase.refine((d) => !d.isPublished || d.consentGiven, {
  message: CONSENT_REQUIRED_MESSAGE,
  path: ["isPublished"],
});
/** Consent rule for updates is checked against the merged record in the route handler. */
export const testimonialUpdateSchema = testimonialBase.partial().refine(nonEmpty, "Nothing to update");

// ───────────── blog ─────────────

const blogBase = z.object({
  title: z.string().trim().min(3).max(140),
  slug: slugSchema.optional().or(z.literal("").transform(() => undefined)),
  category: nullableText(60),
  excerpt: nullableText(300),
  content: z.string().trim().min(1, "Write the post body").max(100_000),
  coverImageUrl: nullableUrl,
  seoTitle: nullableText(70),
  seoDescription: nullableText(170),
  status: ContentStatusEnum.default("DRAFT"),
  publishedAt: nullableDate,
  tags: stringList(15, 40),
});
export const blogCreateSchema = blogBase;
export const blogUpdateSchema = blogBase.partial().refine(nonEmpty, "Nothing to update");

export const blogListQuery = paginationQuery.extend({
  status: ContentStatusEnum.optional(),
  q: z.string().trim().max(100).optional(),
});

// ───────────── workouts ─────────────

export const workoutExerciseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  dayLabel: z.string().trim().min(1).max(40).default("Day 1"),
  sets: nullableInt(1, 20),
  /** "12", "8-10", "30s", "AMRAP" */
  reps: nullableText(20),
  restSeconds: nullableInt(0, 900),
  notes: nullableText(300),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

const workoutBase = z.object({
  memberId: cuid,
  title: z.string().trim().min(2).max(100),
  goal: nullableText(200),
  startDate: nullableDate,
  endDate: nullableDate,
  notes: nullableText(1000),
  /** Managers may pick a trainer; trainers are always set to themselves. */
  trainerId: cuid.nullish().or(z.literal("").transform(() => null)),
  exercises: z.array(workoutExerciseSchema).min(1, "Add at least one exercise").max(60),
});
const datesInOrder = (d: { startDate?: Date | null; endDate?: Date | null }) => !d.startDate || !d.endDate || d.endDate >= d.startDate;
export const workoutCreateSchema = workoutBase.refine(datesInOrder, { message: "End date must be after start date", path: ["endDate"] });
export const workoutUpdateSchema = workoutBase
  .omit({ memberId: true })
  .partial()
  .refine(nonEmpty, "Nothing to update")
  .refine(datesInOrder, { message: "End date must be after start date", path: ["endDate"] });

export const workoutListQuery = paginationQuery.extend({ memberId: cuid.optional() });

// ───────────── member progress ─────────────

export const progressCreateSchema = z
  .object({
    recordedAt: isoDate.optional(),
    weightKg: nullableNumber(20, 350),
    bodyFatPct: nullableNumber(2, 70),
    chestCm: nullableNumber(30, 250),
    waistCm: nullableNumber(30, 250),
    hipsCm: nullableNumber(30, 250),
    armsCm: nullableNumber(10, 100),
    thighsCm: nullableNumber(20, 150),
    notes: nullableText(1000),
  })
  .refine(
    (d) => [d.weightKg, d.bodyFatPct, d.chestCm, d.waistCm, d.hipsCm, d.armsCm, d.thighsCm, d.notes].some((v) => v != null),
    "Enter at least one measurement or a note",
  )
  .refine((d) => !d.recordedAt || d.recordedAt.getTime() <= Date.now() + 86_400_000, {
    message: "Date cannot be in the future",
    path: ["recordedAt"],
  });

// ───────────── site settings ─────────────

const settingShape = Object.fromEntries(
  SETTING_KEYS.map((s) => {
    let schema: z.ZodTypeAny = nullableText(s.type === "textarea" ? 1000 : 200);
    if (s.type === "url") schema = nullableUrl;
    if (s.type === "email")
      schema = nullableText(160).refine((v) => v == null || z.string().email().safeParse(v).success, "Enter a valid email");
    if (s.key === "whatsappNumber")
      schema = nullableText(20)
        .transform((v) => (v == null ? v : v.replace(/\D/g, "")))
        .refine((v) => v == null || /^\d{10,15}$/.test(v), "Digits only, with country code (e.g. 919999999999)");
    return [s.key, schema];
  }),
) as Record<(typeof SETTING_KEYS)[number]["key"], z.ZodTypeAny>;

export const settingsUpdateSchema = z.object(settingShape).partial().strict();
