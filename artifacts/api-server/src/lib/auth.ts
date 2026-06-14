import { getAuth, clerkClient } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable, type User } from "@workspace/db";

export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const { userId } = getAuth(req);
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
}

export function currentUserId(req: Request): string {
  const { userId } = getAuth(req);
  if (!userId) {
    throw new Error("currentUserId called without authentication");
  }
  return userId;
}

export async function provisionUser(userId: string): Promise<User> {
  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  if (existing) return existing;

  let displayName = "Adventurer";
  let email: string | null = null;
  let avatarUrl: string | null = null;

  try {
    const u = await clerkClient.users.getUser(userId);
    const fullName = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
    displayName =
      fullName ||
      u.username ||
      u.emailAddresses[0]?.emailAddress ||
      "Adventurer";
    email = u.emailAddresses[0]?.emailAddress ?? null;
    avatarUrl = u.imageUrl ?? null;
  } catch {
    // Clerk lookup is best-effort; fall back to defaults.
  }

  await db
    .insert(usersTable)
    .values({ id: userId, displayName, email, avatarUrl })
    .onConflictDoNothing();

  const [created] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  return created;
}
