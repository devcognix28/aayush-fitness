export const GYM_NAME = "Aayush Fitness Centre";

export const TRIAL_SLOTS = [
  { value: "MORNING_6_9", label: "6–9 AM" },
  { value: "MIDDAY_9_12", label: "9 AM–12 PM" },
  { value: "AFTERNOON_12_4", label: "12–4 PM" },
  { value: "EVENING_4_7", label: "4–7 PM" },
  { value: "NIGHT_7_10", label: "7–10 PM" },
] as const;

export const slotLabel = (v: string) => TRIAL_SLOTS.find((s) => s.value === v)?.label ?? v;

export const LEAD_STATUSES = ["NEW", "CONTACTED", "TRIAL_BOOKED", "VISITED", "CONVERTED", "NOT_INTERESTED"] as const;
export const TRIAL_STATUSES = ["REQUESTED", "CONFIRMED", "ATTENDED", "NO_SHOW", "CANCELLED"] as const;
export const MANUAL_PAYMENT_METHODS = ["UPI", "CASH", "CARD", "NETBANKING"] as const;

export const humanize = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export const GALLERY_CATEGORIES = [
  "Gym Interior",
  "Equipment",
  "Training Sessions",
  "Trainers",
  "Member Activities",
  "Events",
  "Transformations",
] as const;
export type GalleryCategory = (typeof GALLERY_CATEGORIES)[number];

export const CONTENT_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;

export const BLOG_CATEGORIES = ["Training", "Nutrition", "Weight Loss", "Muscle Gain", "Lifestyle", "Gym News"] as const;

/** Keys allowed in the SiteSetting table, with admin labels. */
export const SETTING_KEYS = [
  { key: "openingHours", label: "Opening hours", type: "textarea", placeholder: "Mon–Sat: 5:30 AM – 10:30 PM\nSun: 7 AM – 12 PM" },
  { key: "contactPhone", label: "Contact phone", type: "text", placeholder: "+91 99999 99999" },
  { key: "whatsappNumber", label: "WhatsApp number", type: "text", placeholder: "919999999999" },
  { key: "contactEmail", label: "Contact email", type: "email", placeholder: "hello@aayushfitness.in" },
  { key: "address", label: "Address", type: "textarea", placeholder: "" },
  { key: "googleMapsUrl", label: "Google Maps link", type: "url", placeholder: "https://maps.app.goo.gl/…" },
  { key: "instagramUrl", label: "Instagram", type: "url", placeholder: "https://instagram.com/…" },
  { key: "facebookUrl", label: "Facebook", type: "url", placeholder: "https://facebook.com/…" },
  { key: "youtubeUrl", label: "YouTube", type: "url", placeholder: "https://youtube.com/@…" },
] as const;
export type SettingKey = (typeof SETTING_KEYS)[number]["key"];

/** "Aayush Fitness Centre!" → "aayush-fitness-centre" */
export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}
