// Field configs for the generic <ResourceForm/> (plain data — safe to pass from server components).
import type { FieldConfig, FieldOption } from "@/components/admin/ResourceForm";
import { BLOG_CATEGORIES, GALLERY_CATEGORIES, SETTING_KEYS, humanize } from "@/lib/constants";
import { ROLES } from "@/lib/permissions";

const opts = (values: readonly string[], label: (v: string) => string = (v) => v): FieldOption[] => values.map((v) => ({ value: v, label: label(v) }));

export const ROLE_OPTIONS = opts(ROLES, humanize);

export const STAFF_CREATE_FIELDS: FieldConfig[] = [
  { name: "fullName", label: "Full name", required: true },
  { name: "email", label: "Login email", type: "email", required: true },
  { name: "phone", label: "Mobile", placeholder: "98765 43210" },
  { name: "role", label: "Role", type: "select", required: true, options: ROLE_OPTIONS },
  { name: "designation", label: "Designation", placeholder: "Front desk / Senior trainer…" },
  { name: "password", label: "Temporary password", type: "password", required: true, hint: "12+ characters with a letter and a number. Ask them to change it after first login." },
];

export const STAFF_EDIT_FIELDS: FieldConfig[] = [
  { name: "fullName", label: "Full name", required: true },
  { name: "phone", label: "Mobile" },
  { name: "designation", label: "Designation" },
];

export function trainerFields(staffOptions: FieldOption[]): FieldConfig[] {
  return [
    { name: "fullName", label: "Name", required: true },
    { name: "slug", label: "URL slug", placeholder: "auto from name", hint: "Lowercase, hyphens. Leave blank to generate." },
    { name: "designation", label: "Designation", placeholder: "Head Trainer" },
    { name: "photoUrl", label: "Photo URL", type: "url", placeholder: "https://… or /images/…" },
    { name: "experienceYears", label: "Experience (years)", type: "number", min: 0, max: 60, span: 1 },
    { name: "staffId", label: "Linked staff login", type: "select", options: staffOptions, span: 3, hint: "Link a Trainer-role login so they see only their assigned members." },
    { name: "qualifications", label: "Qualifications (one per line)", type: "lines", span: 2 },
    { name: "certifications", label: "Certifications (one per line)", type: "lines", span: 2 },
    { name: "specializations", label: "Specialisations (one per line)", type: "lines", span: 2 },
    { name: "languages", label: "Languages (one per line)", type: "lines", span: 2, placeholder: "English\nHindi\nMarathi" },
    { name: "bio", label: "Short bio", type: "textarea", rows: 3 },
    { name: "philosophy", label: "Training philosophy", type: "textarea", rows: 3 },
    { name: "isVerified", label: "Credentials verified", type: "checkbox" },
    { name: "isPublished", label: "Published on website", type: "checkbox" },
    { name: "isFeatured", label: "Featured", type: "checkbox" },
    { name: "isActive", label: "Active", type: "checkbox" },
  ];
}

export const PROGRAMME_FIELDS: FieldConfig[] = [
  { name: "title", label: "Title", required: true },
  { name: "slug", label: "URL slug", placeholder: "auto from title" },
  { name: "level", label: "Level", placeholder: "Beginner / Intermediate / Advanced", span: 1 },
  { name: "durationWeeks", label: "Duration (weeks)", type: "number", min: 1, max: 104, span: 1 },
  { name: "imageUrl", label: "Image URL", type: "url" },
  { name: "summary", label: "Summary", type: "textarea", rows: 2 },
  { name: "description", label: "Description", type: "textarea", rows: 5 },
  { name: "sortOrder", label: "Sort order", type: "number", min: 0, span: 1 },
  { name: "isPublished", label: "Published", type: "checkbox" },
];

export const GALLERY_FIELDS: FieldConfig[] = [
  { name: "imageUrl", label: "Image URL", type: "url", required: true, placeholder: "https://… or /images/…" },
  { name: "category", label: "Category", type: "select", required: true, options: opts(GALLERY_CATEGORIES) },
  { name: "altText", label: "Alt text", required: true, placeholder: "Members training on the squat racks", span: 4 },
  { name: "title", label: "Caption / title" },
  { name: "sortOrder", label: "Sort order", type: "number", min: 0, span: 1 },
  { name: "isPublished", label: "Published", type: "checkbox" },
];

export const TESTIMONIAL_FIELDS: FieldConfig[] = [
  { name: "authorName", label: "Member name", required: true },
  { name: "rating", label: "Rating (1–5)", type: "number", min: 1, max: 5, span: 1 },
  { name: "sortOrder", label: "Sort order", type: "number", min: 0, span: 1 },
  { name: "content", label: "Testimonial", type: "textarea", required: true, rows: 4 },
  { name: "photoUrl", label: "Photo URL", type: "url" },
  { name: "consentSource", label: "Consent evidence", placeholder: "Signed form / WhatsApp msg dated…" },
  { name: "consentGiven", label: "Member consent recorded", type: "checkbox", span: 2 },
  { name: "isPublished", label: "Published (needs consent)", type: "checkbox", span: 2 },
];

export const BLOG_FIELDS: FieldConfig[] = [
  { name: "title", label: "Title", required: true, span: 4 },
  { name: "slug", label: "URL slug", placeholder: "auto from title" },
  { name: "category", label: "Category", type: "select", options: opts(BLOG_CATEGORIES), span: 1 },
  { name: "status", label: "Status", type: "select", required: true, options: opts(["DRAFT", "PUBLISHED", "ARCHIVED"], humanize), span: 1 },
  { name: "coverImageUrl", label: "Cover image URL", type: "url" },
  { name: "publishedAt", label: "Publish date", type: "datetime", hint: "Blank = now, when published." },
  { name: "excerpt", label: "Excerpt", type: "textarea", rows: 2 },
  { name: "content", label: "Body (Markdown)", type: "textarea", required: true, rows: 16, hint: "## Heading · **bold** · *italic* · [link](https://…) · - list · > quote" },
  { name: "seoTitle", label: "SEO title (≤70)" },
  { name: "seoDescription", label: "SEO description (≤170)" },
  { name: "tags", label: "Tags (one per line)", type: "lines", rows: 2 },
];

export const PROGRESS_FIELDS: FieldConfig[] = [
  { name: "recordedAt", label: "Date", type: "date", required: true, span: 1 },
  { name: "weightKg", label: "Weight (kg)", type: "number", step: 0.1, min: 20, max: 350, span: 1 },
  { name: "bodyFatPct", label: "Body fat %", type: "number", step: 0.1, min: 2, max: 70, span: 1 },
  { name: "waistCm", label: "Waist (cm)", type: "number", step: 0.1, span: 1 },
  { name: "chestCm", label: "Chest (cm)", type: "number", step: 0.1, span: 1 },
  { name: "hipsCm", label: "Hips (cm)", type: "number", step: 0.1, span: 1 },
  { name: "armsCm", label: "Arms (cm)", type: "number", step: 0.1, span: 1 },
  { name: "thighsCm", label: "Thighs (cm)", type: "number", step: 0.1, span: 1 },
  { name: "notes", label: "Notes", type: "textarea", rows: 2 },
];

export const SETTINGS_FIELDS: FieldConfig[] = SETTING_KEYS.map((s) => ({
  name: s.key,
  label: s.label,
  type: s.type === "textarea" ? "textarea" : s.type === "email" ? "email" : s.type === "url" ? "url" : "text",
  placeholder: s.placeholder || undefined,
  rows: s.type === "textarea" ? 3 : undefined,
}));

export const CHANGE_PASSWORD_FIELDS: FieldConfig[] = [
  { name: "currentPassword", label: "Current password", type: "password", required: true, span: 4 },
  { name: "newPassword", label: "New password", type: "password", required: true, hint: "12+ characters with a letter and a number." },
  { name: "confirmPassword", label: "Confirm new password", type: "password", required: true },
];

/**
 * Build a ResourceForm `initial` object from a DB record: only the configured fields,
 * Dates → ISO strings, Prisma Decimals → numbers (client components need plain values).
 */
export function initialFrom(fields: FieldConfig[], record: Record<string, unknown>): Record<string, string | number | boolean | string[] | null> {
  const out: Record<string, string | number | boolean | string[] | null> = {};
  for (const f of fields) {
    const v = record[f.name];
    if (v === undefined || v === null) out[f.name] = null;
    else if (v instanceof Date) out[f.name] = v.toISOString();
    else if (typeof v === "object" && v !== null && "toNumber" in v && typeof (v as { toNumber: unknown }).toNumber === "function")
      out[f.name] = (v as { toNumber: () => number }).toNumber();
    else if (Array.isArray(v)) out[f.name] = v.map(String);
    else if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[f.name] = v;
    else out[f.name] = String(v);
  }
  return out;
}
