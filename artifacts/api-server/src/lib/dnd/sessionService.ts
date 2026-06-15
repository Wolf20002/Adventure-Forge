import { eq } from "drizzle-orm";
import {
  db,
  sessionsTable,
  sessionMembersTable,
  usersTable,
  type Session as SessionRow,
} from "@workspace/db";

export async function buildSessionDto(session: SessionRow, userId: string) {
  const members = await db
    .select()
    .from(sessionMembersTable)
    .where(eq(sessionMembersTable.sessionId, session.id));

  const [dm] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, session.dmUserId));

  return {
    id: session.id,
    name: session.name,
    description: session.description,
    inviteCode: session.inviteCode,
    dmUserId: session.dmUserId,
    dmName: dm?.displayName ?? "Unknown DM",
    role: session.dmUserId === userId ? ("dm" as const) : ("player" as const),
    memberCount: members.length,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt ? session.updatedAt.toISOString() : null,
  };
}

export async function isSessionMember(
  sessionId: string | null,
  userId: string,
): Promise<boolean> {
  if (!sessionId) return false;
  const members = await db
    .select()
    .from(sessionMembersTable)
    .where(eq(sessionMembersTable.sessionId, sessionId));
  return members.some((m) => m.userId === userId);
}
