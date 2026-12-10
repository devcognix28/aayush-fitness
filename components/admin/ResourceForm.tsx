"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/client-fetch";
import { Feedback, useAction } from "@/components/admin/forms";

/**
 * Generic, config-driven admin form used by the CMS / staff / settings screens.
 * Field config is plain data so server components can pass it straight through.
 *
 * Value mapping (what the API receives):
 *   text/textarea/url/email/password/select → trimmed string ("" when blank → API turns it into null)
 *   number → number | null · checkbox → boolean · lines → string[] (one per line)
 *   date / datetime → ISO string | "" (cleared)
 */
export type FieldType = "text" | "textarea" | "number" | "checkbox" | "select" | "lines" | "date" | "datetime" | "url" | "email" | "password";

export type FieldOption = { value: string; label: string };

export type FieldConfig = {
  name: string;
  label: string;
  type?: FieldType;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  options?: FieldOption[];
  rows?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Grid columns to span (out of 4). Defaults: textarea/lines → 4, checkbox → 1, others → 2. */
  span?: 1 | 2 | 3 | 4;
  /** Omit from the request body when blank (e.g. password on edit forms). */
  omitIfBlank?: boolean;
};

export type FormValue = string | number | boolean | string[] | null | undefined;

type Props = {
  title?: string;
  endpoint: string;
  method?: "POST" | "PATCH" | "PUT";
  fields: FieldConfig[];
  initial?: Record<string, FormValue>;
  /** Static values merged into the body (e.g. memberId). */
  extra?: Record<string, unknown>;
  submitLabel?: string;
  successMessage?: string;
  /** Show as a button that expands into the form. */
  collapsedLabel?: string;
  resetOnSuccess?: boolean;
  /** Navigate here after a successful submit. */
  redirectTo?: string;
};

const SPAN: Record<number, string> = { 1: "sm:col-span-1", 2: "sm:col-span-2", 3: "sm:col-span-3", 4: "sm:col-span-4" };

function toInputValue(type: FieldType, v: FormValue): string {
  if (v === null || v === undefined) return "";
  if (Array.isArray(v)) return v.join("\n");
  if (type === "date" && typeof v === "string") return v.slice(0, 10);
  if (type === "datetime" && typeof v === "string") {
    // ISO (UTC) → local datetime-local value
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return "";
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  return String(v);
}

export function readFields(fields: FieldConfig[], fd: FormData): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const f of fields) {
    const type = f.type ?? "text";
    const raw = fd.get(f.name);
    const s = typeof raw === "string" ? raw.trim() : "";
    if (f.omitIfBlank && s === "") continue;
    switch (type) {
      case "checkbox":
        body[f.name] = raw === "on";
        break;
      case "number":
        body[f.name] = s === "" ? null : Number(s);
        break;
      case "lines":
        body[f.name] = s.split("\n").map((x) => x.trim()).filter(Boolean);
        break;
      case "datetime":
      case "date":
        body[f.name] = s === "" ? "" : new Date(s).toISOString();
        break;
      default:
        body[f.name] = s;
    }
  }
  return body;
}

export default function ResourceForm({
  title,
  endpoint,
  method = "POST",
  fields,
  initial = {},
  extra,
  submitLabel = "Save",
  successMessage = "Saved",
  collapsedLabel,
  resetOnSuccess = method === "POST",
  redirectTo,
}: Props) {
  const router = useRouter();
  const { run, error, message, loading } = useAction();
  const [open, setOpen] = useState(!collapsedLabel);

  if (!open) {
    return (
      <button type="button" className="btn-primary" onClick={() => setOpen(true)}>
        {collapsedLabel}
      </button>
    );
  }

  return (
    <form
      className={collapsedLabel || title ? "card w-full space-y-4" : "w-full space-y-4"}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const body = { ...readFields(fields, new FormData(form)), ...extra };
        const ok = await run(() => apiFetch(endpoint, { method, body }), successMessage);
        if (ok && resetOnSuccess) form.reset();
        if (ok && redirectTo) router.push(redirectTo);
      }}
    >
      {(title || collapsedLabel) && (
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">{title}</h2>
          {collapsedLabel && (
            <button type="button" className="text-sm text-brand-grey hover:text-brand-white" onClick={() => setOpen(false)}>
              Close
            </button>
          )}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-4">
        {fields.map((f) => {
          const type = f.type ?? "text";
          const span = f.span ?? (type === "textarea" || type === "lines" ? 4 : type === "checkbox" ? 1 : 2);
          const id = `${endpoint}-${f.name}`.replace(/[^a-zA-Z0-9-_]/g, "_");
          const dv = initial[f.name];
          if (type === "checkbox") {
            return (
              <label key={f.name} htmlFor={id} className={`flex items-center gap-2 self-end pb-2 text-sm ${SPAN[span]}`}>
                <input id={id} type="checkbox" name={f.name} defaultChecked={!!dv} /> {f.label}
              </label>
            );
          }
          const common = { id, name: f.name, required: f.required, placeholder: f.placeholder, className: "input", defaultValue: toInputValue(type, dv) };
          return (
            <div key={f.name} className={SPAN[span]}>
              <label className="label" htmlFor={id}>
                {f.label}
                {f.required ? " *" : ""}
              </label>
              {type === "textarea" || type === "lines" ? (
                <textarea {...common} rows={f.rows ?? (type === "lines" ? 3 : 4)} />
              ) : type === "select" ? (
                <select {...common}>
                  {!f.required && <option value="">—</option>}
                  {(f.options ?? []).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  {...common}
                  type={type === "datetime" ? "datetime-local" : type === "url" ? "text" : type}
                  inputMode={type === "url" ? "url" : undefined}
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  autoComplete={type === "password" ? "new-password" : undefined}
                />
              )}
              {f.hint && <p className="mt-1 text-xs text-brand-grey">{f.hint}</p>}
            </div>
          );
        })}
      </div>
      <Feedback error={error} message={message} />
      <button className="btn-primary" disabled={loading}>
        {loading ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}

/** Soft-delete / archive button for any `DELETE endpoint`. */
export function ArchiveButton({ endpoint, confirmText = "Archive this item?", label = "Archive", redirectTo }: { endpoint: string; confirmText?: string; label?: string; redirectTo?: string }) {
  const router = useRouter();
  const { run, error, loading } = useAction();
  return (
    <>
      <button
        type="button"
        className="btn-danger px-3 py-1 text-xs"
        disabled={loading}
        onClick={async (e) => {
          e.preventDefault(); // don't toggle a surrounding <details>
          e.stopPropagation();
          if (!window.confirm(confirmText)) return;
          const ok = await run(() => apiFetch(endpoint, { method: "DELETE" }));
          if (ok && redirectTo) router.push(redirectTo);
        }}
      >
        {label}
      </button>
      {error && <p className="text-xs text-red-400">{error}</p>}
    </>
  );
}

/** One-click PATCH toggle (publish/unpublish, activate/deactivate). */
export function PatchToggle({ endpoint, body, label, danger }: { endpoint: string; body: Record<string, unknown>; label: string; danger?: boolean }) {
  const { run, error, loading } = useAction();
  return (
    <>
      <button
        type="button"
        className={`${danger ? "btn-danger" : "btn-ghost"} px-3 py-1 text-xs`}
        disabled={loading}
        onClick={(e) => {
          e.preventDefault(); // don't toggle a surrounding <details>
          e.stopPropagation();
          run(() => apiFetch(endpoint, { method: "PATCH", body }));
        }}
      >
        {label}
      </button>
      {error && <p className="max-w-[16rem] text-xs text-red-400">{error}</p>}
    </>
  );
}

/** Inline select that PATCHes one field on change (e.g. staff role). */
export function PatchSelect({ endpoint, field, value, options }: { endpoint: string; field: string; value: string; options: FieldOption[] }) {
  const { run, error, loading } = useAction();
  return (
    <>
      <select
        className="input py-1 text-xs"
        defaultValue={value}
        disabled={loading}
        onClick={(e) => e.stopPropagation()}
        onChange={(e) => run(() => apiFetch(endpoint, { method: "PATCH", body: { [field]: e.target.value } }))}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {error && <p className="max-w-[16rem] text-xs text-red-400">{error}</p>}
    </>
  );
}
