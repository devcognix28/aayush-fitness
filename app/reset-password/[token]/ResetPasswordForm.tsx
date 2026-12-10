"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/client-fetch";

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  return (
    <form
      className="mt-6 space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const fd = new FormData(e.currentTarget);
        try {
          await apiFetch("/api/password/reset", {
            method: "POST",
            body: { token, password: String(fd.get("password") ?? ""), confirmPassword: String(fd.get("confirmPassword") ?? "") },
          });
          router.replace("/login?reset=1");
        } catch (err) {
          setError(err instanceof Error ? err.message : "Something went wrong");
          setLoading(false);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="password">New password</label>
        <input id="password" name="password" type="password" autoComplete="new-password" required minLength={12} className="input" />
        <p className="mt-1 text-xs text-brand-grey">At least 12 characters, with a letter and a number.</p>
      </div>
      <div>
        <label className="label" htmlFor="confirmPassword">Confirm password</label>
        <input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required minLength={12} className="input" />
      </div>
      {error && (
        <p className="text-sm text-red-400">
          {error} {error.includes("expired") && <Link href="/forgot-password" className="underline">Request a new link</Link>}
        </p>
      )}
      <button className="btn-primary w-full" disabled={loading}>{loading ? "Saving…" : "Set new password"}</button>
    </form>
  );
}
