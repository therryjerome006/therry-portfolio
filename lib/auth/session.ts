import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isAdminAccount } from "@/lib/auth/owner";
import { createClient } from "@/lib/supabase/server";
import { createSessionToken, SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token";

export { SESSION_COOKIE };
const MAX_AGE = 60 * 60 * 24 * 7;

export async function hasValidSession() {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

// Read-only: the admin layout calls this while rendering, and a Server Component cannot
// change cookies. A cookie held by a non-admin account grants nothing on its own; the
// login action replaces it and /api/admin clears it.
export async function adminAccess() {
  if (!(await hasValidSession())) return false;
  const supabase = await createClient();
  if (!supabase) return false;
  try {
    const { data, error } = await supabase.auth.getUser();
    return !error && isAdminAccount(data.user?.email);
  } catch {
    return false;
  }
}

export async function requireAdmin() {
  if (!(await adminAccess())) redirect("/admin/login");
}

export async function startSession() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(MAX_AGE), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}
