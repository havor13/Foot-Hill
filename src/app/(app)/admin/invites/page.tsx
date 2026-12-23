import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import AdminTabs from "@/components/AdminTabs";
import SubmitButton from "@/components/SubmitButton";
import { timeAgo } from "@/lib/format";
import { inviteOnly, showCode } from "@/lib/invites";
import { createInvites, revokeInvite } from "../../invite-actions";

export const metadata = { title: "Invites" };

export default async function AdminInvitesPage() {
  const admin = await requireUser();
  if (!admin.isAdmin) notFound();

  const [invites, openReports] = await Promise.all([
    prisma.invite.findMany({
      orderBy: [{ usedAt: "asc" }, { createdAt: "desc" }],
      take: 500,
      include: { usedBy: { select: { name: true } } },
    }),
    prisma.report.count({ where: { status: "OPEN" } }),
  ]);
  const used = invites.filter((i) => i.usedAt).length;
  const on = inviteOnly();

  return (
    <div className="grid gap-5">
      <h1 className="page-title">Invites</h1>
      <AdminTabs current="invites" openReports={openReports} />

      <p className={`rounded-xl p-3 text-sm ${on ? "bg-accent-soft text-accent" : "bg-sun-soft"}`}>
        {on
          ? "Sign-up is invite-only. Nobody can join without one of the codes below."
          : "Sign-up is still open to anyone with a school email. To close it, set SIGNUP_MODE to invite in Vercel and redeploy."}
      </p>

      <form action={createInvites} className="card grid gap-3 shadow-sm">
        <h2 className="font-display text-lg font-bold">Make codes</h2>
        <label className="label" htmlFor="names">
          One name per line (one code is made for each)
          <textarea id="names" name="names" rows={5} className="input" placeholder={"Maria Santos\nJohn Mensah"} />
        </label>
        <label className="label" htmlFor="extra">
          Extra codes without a name
          <input id="extra" name="extra" type="number" min={0} max={100} defaultValue={0} className="input w-28" />
        </label>
        <div>
          <SubmitButton pendingText="Making…">Make codes</SubmitButton>
        </div>
        <p className="text-xs text-muted">
          Send each student their own code privately. A code works once. Up to 100 codes at a time.
        </p>
      </form>

      <p className="text-sm text-muted">
        {invites.length} codes made, {used} used, {invites.length - used} waiting.
      </p>

      {invites.length === 0 ? (
        <p className="card text-sm text-muted">No codes yet.</p>
      ) : (
        <ul className="grid gap-2">
          {invites.map((i) => (
            <li key={i.id} className="card flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0">
                <b className="block truncate">{i.label ?? "No name"}</b>
                <span className="block text-sm text-muted">
                  <code className="rounded bg-surface2 px-1.5 py-0.5 text-ink">{showCode(i.code)}</code>{" "}
                  {i.usedAt ? `· used ${timeAgo(i.usedAt)}${i.usedBy ? ` by ${i.usedBy.name}` : ""}` : "· waiting"}
                </span>
              </div>
              {!i.usedAt && (
                <form action={revokeInvite.bind(null, i.id)}>
                  <SubmitButton pendingText="Deleting…" className="btn border-danger text-danger">
                    Delete
                  </SubmitButton>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
