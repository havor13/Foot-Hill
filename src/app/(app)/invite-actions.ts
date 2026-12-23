"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import { makeCode } from "@/lib/invites";

const refresh = () => revalidatePath("/", "layout");
const MAX_AT_ONCE = 100;

/** Makes one single-use invite code per name (one name per line), plus any extra unnamed codes. */
export async function createInvites(formData: FormData): Promise<void> {
  const admin = await requireUser();
  if (!admin.isAdmin) return;

  const names = String(formData.get("names") ?? "")
    .split(/\r?\n/)
    .map((n) => n.trim().slice(0, 80))
    .filter(Boolean);
  const extra = Math.max(0, Math.min(MAX_AT_ONCE, Number.parseInt(String(formData.get("extra") ?? "0"), 10) || 0));
  const labels: (string | null)[] = [...names, ...Array.from({ length: extra }, () => null)].slice(0, MAX_AT_ONCE);
  if (!labels.length) return;

  const rows = new Map<string, string | null>();
  for (const label of labels) {
    let code = makeCode();
    while (rows.has(code)) code = makeCode();
    rows.set(code, label);
  }
  await prisma.invite.createMany({
    data: [...rows].map(([code, label]) => ({ code, label })),
    skipDuplicates: true,
  });
  refresh();
}

/** Deletes a code that has not been used yet. Used codes stay as a record. */
export async function revokeInvite(id: string): Promise<void> {
  const admin = await requireUser();
  if (!admin.isAdmin) return;
  await prisma.invite.deleteMany({ where: { id, usedAt: null } });
  refresh();
}
