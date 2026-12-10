import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api";

/** Linked staff must exist, be a TRAINER and not already linked to another profile. */
export async function assertTrainerStaffLink(staffId: string | null | undefined, exceptTrainerId?: string) {
  if (!staffId) return;
  const staff = await prisma.staff.findFirst({ where: { id: staffId, deletedAt: null }, include: { trainer: true } });
  if (!staff) throw new ApiError(422, "Linked staff member not found");
  if (staff.role !== "TRAINER") throw new ApiError(422, "Only staff with the Trainer role can be linked to a trainer profile");
  if (staff.trainer && staff.trainer.id !== exceptTrainerId) throw new ApiError(409, "That staff member is already linked to another trainer profile");
}
