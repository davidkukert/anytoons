import { and, asc, db, eq, profiles } from "@anytoons/db";
import { auth } from "../lib/auth";

export interface AuthenticatedContext {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
    role: "user" | "admin";
  };
}

export async function getOptionalAuth(request: Request): Promise<AuthenticatedContext | null> {
  try {
    const session = await auth.api.getSession({
      headers: request.headers,
    });
    if (!session?.user) return null;
    const role = (session.user as { role?: string }).role === "admin" ? "admin" : "user";
    return {
      user: {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        role,
      },
    };
  } catch {
    return null;
  }
}

export async function resolveProfile(request: Request, userId: string) {
  const requestedProfileId = request.headers.get("x-profile-id");
  if (requestedProfileId) {
    const found = await db.query.profiles.findFirst({
      where: and(eq(profiles.id, requestedProfileId), eq(profiles.userId, userId)),
    });
    if (found) return found;
  }

  const [firstProfile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .orderBy(asc(profiles.createdAt))
    .limit(1);

  return firstProfile ?? null;
}
