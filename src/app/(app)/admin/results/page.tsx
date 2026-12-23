import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";
import AdminTabs from "@/components/AdminTabs";
import { timeAgo } from "@/lib/format";
import { loadResults } from "@/lib/results";

export const metadata = { title: "Test results" };

function Stat({ value, label, note }: { value: number | string; label: string; note?: string }) {
  return (
    <div className="card">
      <b className="block font-display text-2xl">{value}</b>
      <span className="text-sm">{label}</span>
      {note && <span className="mt-0.5 block text-xs text-muted">{note}</span>}
    </div>
  );
}

export default async function AdminResultsPage() {
  const admin = await requireUser();
  if (!admin.isAdmin) notFound();

  const [{ rows, totals, topMajors, signupsByDay }, openReports] = await Promise.all([
    loadResults(),
    prisma.report.count({ where: { status: "OPEN" } }),
  ]);
  const ranked = [...rows].sort(
    (a, b) => (b.lastActive?.getTime() ?? 0) - (a.lastActive?.getTime() ?? 0) || b.posts + b.messages - (a.posts + a.messages),
  );

  return (
    <div className="grid gap-5">
      <h1 className="page-title">Test results</h1>
      <AdminTabs current="results" openReports={openReports} />
      <p className="text-sm text-muted">
        Counts for everyone who is not an admin. The app does not record sign-ins, so &quot;active&quot; means the person posted,
        commented, reacted, sent a message or started a call.
      </p>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={`${totals.invitesUsed} / ${totals.invitesTotal}`} label="Invite codes used" />
        <Stat value={totals.accounts} label="Accounts" note={`${totals.verified} confirmed their email`} />
        <Stat value={totals.activeWeek} label="Active in the last 7 days" note={`${totals.activeEver} active at least once`} />
        <Stat value={totals.neverActive} label="Never active" note="Signed up but did nothing yet" />
        <Stat value={totals.posts} label="Posts" />
        <Stat value={totals.comments} label="Comments" />
        <Stat value={totals.messages} label="Chat messages" />
        <Stat value={totals.reactions} label="Emoji reactions" />
        <Stat value={totals.calls} label="Calls started" />
        <Stat value={totals.rsvps} label="Event RSVPs" />
        <Stat value={totals.reportsOpen + totals.reportsDismissed} label="Reports made" note={`${totals.reportsOpen} waiting`} />
        <Stat value={totals.suspended} label="Suspended" />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <a href="/admin/results/export" download className="btn">
          Download CSV for Pathway
        </a>
        <span className="text-xs text-muted">The file has no names or emails.</span>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="card grid gap-2">
          <h2 className="font-display text-lg font-bold">Degrees and majors</h2>
          {topMajors.length === 0 ? (
            <p className="text-sm text-muted">No accounts yet.</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {topMajors.map(([name, n]) => (
                <li key={name} className="flex justify-between gap-3">
                  <span className="truncate">{name}</span>
                  <b>{n}</b>
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted">Countries are not stored in the app. Use your selection sheet for those.</p>
        </section>
        <section className="card grid gap-2">
          <h2 className="font-display text-lg font-bold">Sign-ups by day</h2>
          {signupsByDay.length === 0 ? (
            <p className="text-sm text-muted">No accounts yet.</p>
          ) : (
            <ul className="grid gap-1 text-sm">
              {signupsByDay.map(([day, n]) => (
                <li key={day} className="flex justify-between gap-3">
                  <span>{day}</span>
                  <b>{n}</b>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card grid gap-3 overflow-x-auto">
        <h2 className="font-display text-lg font-bold">Each tester</h2>
        {ranked.length === 0 ? (
          <p className="text-sm text-muted">No accounts yet.</p>
        ) : (
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                <th className="py-1 pr-3">Name</th>
                <th className="pr-3">Major</th>
                <th className="pr-3">Joined</th>
                <th className="pr-3">Posts</th>
                <th className="pr-3">Comments</th>
                <th className="pr-3">Messages</th>
                <th className="pr-3">Last active</th>
              </tr>
            </thead>
            <tbody>
              {ranked.slice(0, 200).map((r) => (
                <tr key={r.n} className="border-t border-line">
                  <td className="py-1.5 pr-3 font-semibold">
                    {r.name}
                    {r.suspended ? " (suspended)" : ""}
                  </td>
                  <td className="pr-3">{r.major ?? ""}</td>
                  <td className="pr-3">{timeAgo(r.joined)}</td>
                  <td className="pr-3">{r.posts}</td>
                  <td className="pr-3">{r.comments}</td>
                  <td className="pr-3">{r.messages}</td>
                  <td className="pr-3">{r.lastActive ? timeAgo(r.lastActive) : "never"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
