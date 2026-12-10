"use client";

import { useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/client-fetch";

export default function ForgotPasswordForm() {
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (done) {
    return (
      <div className="mt-6 space-y-4">
        <p className="text-sm text-emerald-400">{done}</p>
        <p className="text-sm text-brand-grey">The link expires in 1 hour and works once. Check your spam folder if it doesn&apos;t arrive.</p>
        <Link href="/login" className="btn-ghost w-full">Back to login</Link>
      </div>
    );
  }

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const email = String(new FormData(e.currentTarget).get("email") ?? "");
        try {
          const res = await apiFetch<{ message: string }>("/api/password/forgot", { method: "POST", body: { email } });
          setDone(res.message);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
          setLoading(false);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="email">Staff email</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="input" />
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
      <button className="btn-primary w-full" disabled={loading}>{loading ? "Sending…" : "Email me a reset link"}</button>
      <p className="text-center text-sm">
        <Link href="/login" className="text-brand-grey hover:text-brand-white">Back to login</Link>
      </p>
    </form>
  );
}
