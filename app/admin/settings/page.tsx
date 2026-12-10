import { requirePagePermission } from "@/lib/rbac";
import { getSiteSettings } from "@/lib/settings";
import { SETTINGS_FIELDS } from "@/lib/admin-fields";
import { PageHeader } from "@/components/admin/ui";
import ResourceForm from "@/components/admin/ResourceForm";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requirePagePermission("settings:manage");
  const settings = await getSiteSettings();
  return (
    <>
      <PageHeader title="Site settings" subtitle="Opening hours, contact details and social links used across the website." />
      <div className="card max-w-3xl">
        <ResourceForm endpoint="/api/settings" method="PUT" fields={SETTINGS_FIELDS} initial={settings} submitLabel="Save settings" successMessage="Settings saved" resetOnSuccess={false} />
      </div>
    </>
  );
}
