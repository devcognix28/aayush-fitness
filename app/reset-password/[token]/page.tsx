import ResetPasswordForm from "./ResetPasswordForm";

export const metadata = { title: "Choose a new password", robots: { index: false } };
export const dynamic = "force-dynamic";

// The token is validated (hash lookup, expiry, single use) only when the form is submitted,
// so merely opening the link never consumes it.
export default function ResetPasswordPage({ params }: { params: { token: string } }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-orange">Aayush Fitness</p>
        <h1 className="mt-1 text-xl font-bold">Choose a new password</h1>
        <ResetPasswordForm token={params.token} />
      </div>
    </main>
  );
}
