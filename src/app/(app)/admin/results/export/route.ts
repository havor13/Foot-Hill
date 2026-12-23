import { requireUser } from "@/lib/session";
import { loadResults } from "@/lib/results";

export const dynamic = "force-dynamic";

const cell = (v: string | number | boolean | null) => {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** One row per tester, with no names or emails, so it can be shared with Pathway. */
export async function GET() {
  const admin = await requireUser();
  if (!admin.isAdmin) return new Response("Not found", { status: 404 });

  const { rows } = await loadResults();
  const header = ["tester", "role", "guest", "major", "joined", "email_confirmed", "posts", "comments", "messages", "reactions", "calls_started", "rsvps", "last_active"];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.n,
        r.role,
        r.isGuest,
        r.major,
        r.joined.toISOString().slice(0, 10),
        r.verified,
        r.posts,
        r.comments,
        r.messages,
        r.reactions,
        r.calls,
        r.rsvps,
        r.lastActive ? r.lastActive.toISOString().slice(0, 10) : null,
      ]
        .map(cell)
        .join(","),
    );
  }
  return new Response(lines.join("\n") + "\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="foothill-commons-test-results.csv"',
      "Cache-Control": "no-store",
    },
  });
}
