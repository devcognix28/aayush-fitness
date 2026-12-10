import ForgotPasswordForm from "./ForgotPasswordForm";

export const metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="card w-full max-w-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-orange">Aayush Fitness</p>
        <h1 className="mt-1 text-xl font-bold">Reset your password</h1>
        <p className="mt-2 text-sm text-brand-grey">Enter your staff email and we&apos;ll send you a link to choose a new password.</p>
        <ForgotPasswordForm />
      </div>
    </main>
  );
}
