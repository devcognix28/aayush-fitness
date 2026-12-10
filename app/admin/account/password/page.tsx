import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/rbac";
import { CHANGE_PASSWORD_FIELDS } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import ResourceForm from "@/components/admin/ResourceForm";

export const metadata = { title: "Change password" };

export default async function ChangePasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  return (
    <>
      <PageHeader title="Change password" subtitle={`Signed in as ${user.email}`} />
      <div className="card max-w-xl">
        <ResourceForm endpoint="/api/password/change" method="POST" fields={CHANGE_PASSWORD_FIELDS} submitLabel="Update password" successMessage="Password updated." />
      </div>
    </>
  );
}
