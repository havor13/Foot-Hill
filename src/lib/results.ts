import { prisma } from "@/lib/db";

export type TesterRow = {
  n: number;
  name: string;
  major: string | null;
  role: string;
  isGuest: boolean;
  joined: Date;
  verified: boolean;
  suspended: boolean;
  posts: number;
  comments: number;
  messages: number;
  reactions: number;
  calls: number;
  rsvps: number;
  lastActive: Date | null;
};

const DAY = 24 * 60 * 60 * 1000;

/** Everything the Test results page and its CSV download show. Admins are not counted as testers. */
export async function loadResults() {
  const users = await prisma.user.findMany({
    where: { isAdmin: false },
    orderBy: { createdAt: "asc" },
    select: { id: true, name: true, major: true, role: true, isGuest: true, createdAt: true, emailVerified: true, suspendedAt: true },
  });
  const ids = users.map((u) => u.id);

  const [postRows, commentRows, messageRows, reactionRows, callRows, rsvpRows, callsTotal, reportsOpen, reportsDismissed, invitesTotal, invitesUsed] =
    await Promise.all([
      prisma.post.groupBy({ by: ["authorId"], where: { authorId: { in: ids } }, _count: { _all: true }, _max: { createdAt: true } }),
      prisma.comment.groupBy({ by: ["authorId"], where: { authorId: { in: ids } }, _count: { _all: true }, _max: { createdAt: true } }),
      prisma.message.groupBy({ by: ["senderId"], where: { senderId: { in: ids } }, _count: { _all: true }, _max: { createdAt: true } }),
      prisma.reaction.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true }, _max: { createdAt: true } }),
      prisma.call.groupBy({ by: ["startedById"], where: { startedById: { in: ids } }, _count: { _all: true }, _max: { startedAt: true } }),
      prisma.rsvp.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _count: { _all: true } }),
      prisma.call.count(),
      prisma.report.count({ where: { status: "OPEN" } }),
      prisma.report.count({ where: { status: "DISMISSED" } }),
      prisma.invite.count(),
      prisma.invite.count({ where: { usedAt: { not: null } } }),
    ]);

  const posts = new Map(postRows.map((r) => [r.authorId, r._count._all]));
  const comments = new Map(commentRows.map((r) => [r.authorId, r._count._all]));
  const messages = new Map(messageRows.map((r) => [r.senderId, r._count._all]));
  const reactions = new Map(reactionRows.map((r) => [r.userId, r._count._all]));
  const calls = new Map(callRows.map((r) => [r.startedById, r._count._all]));
  const rsvps = new Map(rsvpRows.map((r) => [r.userId, r._count._all]));

  const last = new Map<string, Date>();
  const touch = (id: string, d: Date | null | undefined) => {
    if (!d) return;
    const prev = last.get(id);
    if (!prev || d > prev) last.set(id, d);
  };
  for (const r of postRows) touch(r.authorId, r._max.createdAt);
  for (const r of commentRows) touch(r.authorId, r._max.createdAt);
  for (const r of messageRows) touch(r.senderId, r._max.createdAt);
  for (const r of reactionRows) touch(r.userId, r._max.createdAt);
  for (const r of callRows) touch(r.startedById, r._max.startedAt);

  const rows: TesterRow[] = users.map((u, i) => ({
    n: i + 1,
    name: u.name,
    major: u.major,
    role: u.role,
    isGuest: u.isGuest,
    joined: u.createdAt,
    verified: Boolean(u.emailVerified),
    suspended: Boolean(u.suspendedAt),
    posts: posts.get(u.id) ?? 0,
    comments: comments.get(u.id) ?? 0,
    messages: messages.get(u.id) ?? 0,
    reactions: reactions.get(u.id) ?? 0,
    calls: calls.get(u.id) ?? 0,
    rsvps: rsvps.get(u.id) ?? 0,
    lastActive: last.get(u.id) ?? null,
  }));

  const now = Date.now();
  const sum = (key: "posts" | "comments" | "messages" | "reactions" | "rsvps") => rows.reduce((a, r) => a + r[key], 0);
  const activeWeek = rows.filter((r) => r.lastActive && now - r.lastActive.getTime() <= 7 * DAY).length;
  const activeEver = rows.filter((r) => r.lastActive).length;

  const majors = new Map<string, number>();
  for (const r of rows) majors.set(r.major?.trim() || "Not given", (majors.get(r.major?.trim() || "Not given") ?? 0) + 1);
  const topMajors = [...majors].sort((a, b) => b[1] - a[1]).slice(0, 10);

  const perDay = new Map<string, number>();
  for (const r of rows) {
    const day = r.joined.toISOString().slice(0, 10);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  const signupsByDay = [...perDay].sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 14);

  return {
    rows,
    totals: {
      accounts: rows.length,
      verified: rows.filter((r) => r.verified).length,
      guests: rows.filter((r) => r.isGuest).length,
      alumni: rows.filter((r) => r.role === "ALUMNI").length,
      suspended: rows.filter((r) => r.suspended).length,
      activeWeek,
      activeEver,
      neverActive: rows.length - activeEver,
      posts: sum("posts"),
      comments: sum("comments"),
      messages: sum("messages"),
      reactions: sum("reactions"),
      rsvps: sum("rsvps"),
      calls: callsTotal,
      reportsOpen,
      reportsDismissed,
      invitesTotal,
      invitesUsed,
    },
    topMajors,
    signupsByDay,
  };
}
