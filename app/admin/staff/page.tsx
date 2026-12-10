import { prisma } from "@/lib/prisma";
import { requirePagePermission } from "@/lib/rbac";
import { formatDateIST } from "@/lib/dates";
import { humanize } from "@/lib/constants";
import { initialFrom, ROLE_OPTIONS, STAFF_CREATE_FIELDS, STAFF_EDIT_FIELDS } from "@/lib/admin-fields";
import { PageHeader, StatusBadge } from "@/components/admin/ui";
import EditableItem from "@/components/admin/EditableItem";
import ResourceForm, { ArchiveButton, PatchSelect, PatchToggle } from "@/components/admin/ResourceForm";

export const metadata = { title: "Staff" };

export default async function StaffPage() {
  const user = await requirePagePermission("staff:manage");
  const staff = await prisma.staff.findMany({
    where: { deletedAt: null },
    orderBy: [{ isActive: "desc" }, { role: "asc" }, { fullName: "asc" }],
    include: { adminUser: { select: { id: true, email: true, lastLoginAt: true, lockedUntil: true } }, trainer: { select: { fullName: true } } },
  });
  const now = new Date();

  return (
    <>
      <PageHeader title="Staff & logins" subtitle="Super Admin only. Role and status changes apply at the user's next sign-in (sessions last up to 12h).">
        <ResourceForm collapsedLabel="+ Add staff" title="New staff member" endpoint="/api/staff" fields={STAFF_CREATE_FIELDS} initial={{ role: "RECEPTION" }} submitLabel="Create staff & login" successMessage="Staff member created — share the temporary password securely." />
      </PageHeader>

      <div className="space-y-3">
        {staff.map((s) => {
          const self = s.adminUser?.id === user.id;
          const locked = s.adminUser?.lockedUntil && s.adminUser.lockedUntil > now;
          return (
            <EditableItem
              key={s.id}
              summary={
                <div>
                  <p className="font-medium">
                    {s.fullName} {self && <span className="text-xs text-brand-grey">(you)</span>}
                  </p>
                  <p className="text-xs text-brand-grey">
                    {[s.adminUser?.email ?? s.email ?? "no login", s.phone, s.designation, s.trainer ? `trainer profile: ${s.trainer.fullName}` : null].filter(Boolean).join(" · ")}
                  </p>
                  <p className="text-xs text-brand-grey">
                    Last login: {formatDateIST(s.adminUser?.lastLoginAt, true)}
                    {locked ? " · 🔒 locked (too many failed attempts)" : ""}
                  </p>
                </div>
              }
              actions={
                <>
                  <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} />
                  {self ? (
                    <span className="badge bg-white/10 text-brand-grey">{humanize(s.role)}</span>
                  ) : (
                    <PatchSelect endpoint={`/api/staff/${s.id}`} field="role" value={s.role} options={ROLE_OPTIONS} />
                  )}
                  {!self && (
                    <PatchToggle endpoint={`/api/staff/${s.id}`} body={{ isActive: !s.isActive }} label={s.isActive ? "Deactivate" : "Reactivate"} danger={s.isActive} />
                  )}
                </>
              }
            >
              <div className="space-y-4">
                <ResourceForm endpoint={`/api/staff/${s.id}`} method="PATCH" fields={STAFF_EDIT_FIELDS} initial={initialFrom(STAFF_EDIT_FIELDS, s)} submitLabel="Save profile" />
                <p className="text-xs text-brand-grey">
                  Forgotten password? They can use “Forgot password” on the login page. Locked accounts unlock after 15 minutes or when reactivated.
                </p>
                {!self && <ArchiveButton endpoint={`/api/staff/${s.id}`} confirmText={`Archive ${s.fullName}? Their login is disabled permanently; history is kept.`} />}
              </div>
            </EditableItem>
          );
        })}
      </div>
    </>
  );
}
